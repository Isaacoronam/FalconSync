import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.MONGODB_URI_TEST ??
  'mongodb://127.0.0.1:27018/falconsync_content_test?replicaSet=falconsyncTest';
process.env.JWT_ACCESS_SECRET =
  'test-access-secret-with-more-than-32-characters';
process.env.JWT_REFRESH_SECRET =
  'test-refresh-secret-with-more-than-32-characters';
process.env.BCRYPT_COST = '10';

const { default: app } = await import('../index.js');
const { connectDB, disconnectDB } = await import('../databases/db.js');
const { default: AuditLog } = await import('../databases/models/AuditLog.js');
const { default: ContentProposal } = await import(
  '../databases/models/ContentProposal.js'
);
const { default: Location } = await import('../databases/models/Location.js');
const { default: Notification } = await import(
  '../databases/models/Notification.js'
);
const { default: RefreshSession } = await import(
  '../databases/models/RefreshSession.js'
);
const { default: User } = await import('../databases/models/User.js');
const { hashPassword } = await import('../microservices/authService.js');

const PASSWORD = 'UsuarioSegura123';

async function clearTestData() {
  await Promise.all([
    User.deleteMany({}),
    RefreshSession.deleteMany({}),
    ContentProposal.deleteMany({}),
    Location.deleteMany({}),
    AuditLog.deleteMany({}),
    Notification.deleteMany({}),
  ]);
}

async function createUser(email, role = 'user') {
  return User.create({
    name: `Persona ${role}`,
    surname: 'Editorial',
    email,
    passwordHash: await hashPassword(PASSWORD),
    role,
    mustChangePassword: false,
  });
}

async function authorizationFor(email) {
  const response = await request(app)
    .post('/api/auth/login')
    .send({ email, password: PASSWORD });

  assert.equal(
    response.status,
    200,
    `No se pudo iniciar sesión con ${email}: ${JSON.stringify(response.body)}`,
  );

  return `Bearer ${response.body.data.accessToken}`;
}

let locationSequence = 0;

async function createLocation(overrides = {}) {
  locationSequence += 1;

  return Location.create({
    title: `Casa editorial ${locationSequence}`,
    slug: `casa-editorial-${locationSequence}-${Date.now()}`,
    category: 'architecture',
    description: 'Ficha publicada de prueba para la mesa editorial.',
    historicalPeriod: 'Siglo XVIII',
    historicalStory: 'Historia original de la ficha.',
    whatIs: 'Presentación original de la ficha.',
    interestingFacts: ['Dato original de la ficha.'],
    visitorInfo: 'Visita exterior.',
    contentSources: ['https://example.org/fuente-original'],
    contentCitations: [],
    location: {
      type: 'Point',
      coordinates: [-69.68, 11.41],
    },
    status: 'published',
    coordinateVerifiedAt: new Date(),
    ...overrides,
  });
}

function ifMatch(version) {
  return `"${version}"`;
}

async function waitForNotification(filter, timeoutMs = 2000) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const notification = await Notification.findOne(filter);

    if (notification) {
      return notification;
    }

    await new Promise((resolve) => setTimeout(resolve, 50));
  }

  return null;
}

describe('Mesa editorial del historiador', () => {
  let historianA;
  let historianB;
  let inspector;
  let admin;
  let authA;
  let authB;

  before(async () => {
    await connectDB();
    await Promise.all([
      User.init(),
      RefreshSession.init(),
      ContentProposal.init(),
      Location.init(),
      AuditLog.init(),
      Notification.init(),
    ]);
  });

  beforeEach(async () => {
    await clearTestData();
    historianA = await createUser('historian-a@content.local', 'historian');
    historianB = await createUser('historian-b@content.local', 'historian');
    inspector = await createUser('inspector@content.local', 'inspector');
    admin = await createUser('admin@content.local', 'admin');
    authA = await authorizationFor(historianA.email);
    authB = await authorizationFor(historianB.email);
  });

  after(async () => {
    await clearTestData();
    await disconnectDB();
  });

  it('crea, edita, envía, revisa y aplica una propuesta editorial', async () => {
    const location = await createLocation();

    const created = await request(app)
      .post('/api/content')
      .set('Authorization', authA)
      .send({
        locationId: String(location._id),
        proposed: {
          historicalStory: 'Historia corregida con una fuente verificable.',
          contentSources: ['https://example.org/fuente-verificada'],
        },
        changeSummary: 'Corrige la historia y añade la fuente consultada.',
      });

    assert.equal(created.status, 201, JSON.stringify(created.body));
    assert.equal(created.body.data.status, 'draft');
    assert.equal(created.body.data.version, 0);
    assert.equal(created.body.data.location.title, location.title);
    assert.equal(created.headers.etag, ifMatch(0));

    const proposalId = created.body.data.id;

    const updated = await request(app)
      .patch(`/api/content/${proposalId}`)
      .set('Authorization', authA)
      .set('If-Match', ifMatch(0))
      .send({
        proposed: { historicalPeriod: 'Siglo XIX' },
        changeSummary:
          'Ajusta el periodo histórico y conserva la fuente verificable.',
      });

    assert.equal(updated.status, 200, JSON.stringify(updated.body));
    assert.equal(updated.body.data.version, 1);
    assert.equal(updated.body.data.proposed.historicalPeriod, 'Siglo XIX');
    assert.equal(
      updated.body.data.proposed.historicalStory,
      'Historia corregida con una fuente verificable.',
    );

    const submitted = await request(app)
      .post(`/api/content/${proposalId}/submit`)
      .set('Authorization', authA)
      .set('If-Match', ifMatch(1))
      .send({});

    assert.equal(submitted.status, 200, JSON.stringify(submitted.body));
    assert.equal(submitted.body.data.status, 'submitted');
    assert.equal(submitted.body.data.version, 2);

    const reviewQueue = await request(app)
      .get('/api/content?scope=review')
      .set('Authorization', authB);

    assert.equal(reviewQueue.status, 200);
    assert.equal(
      reviewQueue.body.data.some((item) => item.id === proposalId),
      true,
    );

    const approved = await request(app)
      .post(`/api/content/${proposalId}/review`)
      .set('Authorization', authB)
      .set('If-Match', ifMatch(2))
      .send({ decision: 'approve', comment: 'La fuente respalda el cambio.' });

    assert.equal(approved.status, 200, JSON.stringify(approved.body));
    assert.equal(approved.body.data.status, 'approved');
    assert.equal(approved.body.data.version, 3);
    assert.equal(approved.body.data.reviewer.name, historianB.name);

    const refreshed = await Location.findById(location._id);
    assert.equal(
      refreshed.historicalStory,
      'Historia corregida con una fuente verificable.',
    );
    assert.equal(refreshed.historicalPeriod, 'Siglo XIX');
    assert.deepEqual(refreshed.contentSources, [
      'https://example.org/fuente-verificada',
    ]);
    assert.ok(refreshed.contentReviewedAt);

    const audit = await AuditLog.findOne({
      action: 'content.approved',
      entityId: new mongoose.Types.ObjectId(proposalId),
    });

    assert.ok(audit);
    assert.equal(audit.actorEmail, historianB.email);

    const notification = await waitForNotification({
      userId: historianA._id,
      type: 'content.reviewed',
    });

    assert.ok(notification);
    assert.match(notification.title, /aprobada/u);
  });

  it('impide que el autor revise su propia propuesta', async () => {
    const location = await createLocation();
    const created = await request(app)
      .post('/api/content')
      .set('Authorization', authA)
      .send({
        locationId: String(location._id),
        proposed: { historicalStory: 'Otra historia documentada.' },
        changeSummary: 'Amplía la historia con documentación nueva.',
      });

    const submitted = await request(app)
      .post(`/api/content/${created.body.data.id}/submit`)
      .set('Authorization', authA)
      .set('If-Match', ifMatch(created.body.data.version))
      .send({});

    const selfReview = await request(app)
      .post(`/api/content/${created.body.data.id}/review`)
      .set('Authorization', authA)
      .set('If-Match', ifMatch(submitted.body.data.version))
      .send({ decision: 'approve' });

    assert.equal(selfReview.status, 403);
    assert.equal(selfReview.body.error.code, 'SELF_REVIEW_FORBIDDEN');
  });

  it('rechaza, conserva la ficha y permite reabrir la propuesta', async () => {
    const location = await createLocation();
    const created = await request(app)
      .post('/api/content')
      .set('Authorization', authA)
      .send({
        locationId: String(location._id),
        proposed: { historicalStory: 'Historia propuesta que será rechazada.' },
        changeSummary: 'Propone una historia que necesita más fuentes.',
      });

    const submitted = await request(app)
      .post(`/api/content/${created.body.data.id}/submit`)
      .set('Authorization', authA)
      .set('If-Match', ifMatch(created.body.data.version))
      .send({});

    const rejected = await request(app)
      .post(`/api/content/${created.body.data.id}/review`)
      .set('Authorization', authB)
      .set('If-Match', ifMatch(submitted.body.data.version))
      .send({
        decision: 'reject',
        comment: 'Falta contrastar la fecha con una segunda fuente.',
      });

    assert.equal(rejected.status, 200, JSON.stringify(rejected.body));
    assert.equal(rejected.body.data.status, 'rejected');
    assert.match(rejected.body.data.reviewComment, /segunda fuente/u);

    const untouched = await Location.findById(location._id);
    assert.equal(untouched.historicalStory, 'Historia original de la ficha.');

    const reopened = await request(app)
      .patch(`/api/content/${created.body.data.id}`)
      .set('Authorization', authA)
      .set('If-Match', ifMatch(rejected.body.data.version))
      .send({
        proposed: {
          historicalStory:
            'Historia propuesta con una segunda fuente contrastada.',
        },
        changeSummary: 'Añade la segunda fuente solicitada por la revisión.',
      });

    assert.equal(reopened.status, 200, JSON.stringify(reopened.body));
    assert.equal(reopened.body.data.status, 'draft');
    assert.equal(reopened.body.data.reviewComment, '');
    assert.equal(reopened.body.data.reviewer, null);
  });

  it('bloquea la aprobación si la ficha cambió durante la revisión', async () => {
    const location = await createLocation();
    const created = await request(app)
      .post('/api/content')
      .set('Authorization', authA)
      .send({
        locationId: String(location._id),
        proposed: { historicalStory: 'Historia que quedará obsoleta.' },
        changeSummary: 'Propone una corrección mientras la ficha cambia.',
      });

    const submitted = await request(app)
      .post(`/api/content/${created.body.data.id}/submit`)
      .set('Authorization', authA)
      .set('If-Match', ifMatch(created.body.data.version))
      .send({});

    await Location.updateOne(
      { _id: location._id },
      { $set: { historicalStory: 'Cambio externo posterior a la propuesta.' } },
    );

    const stale = await request(app)
      .post(`/api/content/${created.body.data.id}/review`)
      .set('Authorization', authB)
      .set('If-Match', ifMatch(submitted.body.data.version))
      .send({ decision: 'approve' });

    assert.equal(stale.status, 409);
    assert.equal(stale.body.error.code, 'CONTENT_STALE');
    assert.deepEqual(stale.body.error.details.fields, ['historicalStory']);
  });

  it('separa los permisos editoriales del resto de roles', async () => {
    const location = await createLocation();
    const created = await request(app)
      .post('/api/content')
      .set('Authorization', authA)
      .send({
        locationId: String(location._id),
        proposed: { visitorInfo: 'Visitas con reserva previa.' },
        changeSummary: 'Actualiza la información práctica para visitantes.',
      });

    assert.equal(created.status, 201);

    for (const authorization of [
      await authorizationFor(inspector.email),
      await authorizationFor(admin.email),
    ]) {
      const list = await request(app)
        .get('/api/content')
        .set('Authorization', authorization);
      assert.equal(list.status, 403);

      const targets = await request(app)
        .get('/api/content/targets')
        .set('Authorization', authorization);
      assert.equal(targets.status, 403);
    }

    const targets = await request(app)
      .get('/api/content/targets')
      .set('Authorization', authA);

    assert.equal(targets.status, 200);
    assert.equal(
      targets.body.data.some((item) => item.id === String(location._id)),
      true,
    );

    const targetDetail = await request(app)
      .get(`/api/content/targets/${location._id}`)
      .set('Authorization', authA);

    assert.equal(targetDetail.status, 200);
    assert.equal(
      targetDetail.body.data.fields.historicalStory,
      'Historia original de la ficha.',
    );
  });

  it('valida los campos editoriales y el versionado optimista', async () => {
    const location = await createLocation();

    const unknownField = await request(app)
      .post('/api/content')
      .set('Authorization', authA)
      .send({
        locationId: String(location._id),
        proposed: { latitude: 11.4 },
        changeSummary: 'Intento de cambiar un dato técnico no editable.',
      });

    assert.equal(unknownField.status, 422);

    const invalidUrl = await request(app)
      .post('/api/content')
      .set('Authorization', authA)
      .send({
        locationId: String(location._id),
        proposed: { contentSources: ['no-es-una-url'] },
        changeSummary: 'Añade una fuente con formato inválido.',
      });

    assert.equal(invalidUrl.status, 422);

    const noChanges = await request(app)
      .post('/api/content')
      .set('Authorization', authA)
      .send({
        locationId: String(location._id),
        proposed: {
          historicalStory: 'Historia original de la ficha.',
        },
        changeSummary: 'No debería aceptarse sin cambios reales.',
      });

    assert.equal(noChanges.status, 409);
    assert.equal(noChanges.body.error.code, 'NO_CONTENT_CHANGES');

    const created = await request(app)
      .post('/api/content')
      .set('Authorization', authA)
      .send({
        locationId: String(location._id),
        proposed: { historicalStory: 'Historia para probar versiones.' },
        changeSummary: '',
      });

    assert.equal(created.status, 201);

    const conflict = await request(app)
      .patch(`/api/content/${created.body.data.id}`)
      .set('Authorization', authA)
      .set('If-Match', ifMatch(5))
      .send({ proposed: { historicalStory: 'Otro texto.' } });

    assert.equal(conflict.status, 409);
    assert.equal(conflict.body.error.code, 'VERSION_CONFLICT');

    const submitWithoutSummary = await request(app)
      .post(`/api/content/${created.body.data.id}/submit`)
      .set('Authorization', authA)
      .set('If-Match', ifMatch(created.body.data.version))
      .send({});

    assert.equal(submitWithoutSummary.status, 422);
  });

  it('no expone borradores ajenos antes de enviarlos a revisión', async () => {
    const location = await createLocation();
    const created = await request(app)
      .post('/api/content')
      .set('Authorization', authA)
      .send({
        locationId: String(location._id),
        proposed: { whatIs: 'Borrador privado de la autora.' },
        changeSummary: 'Prepara una corrección todavía no enviada.',
      });

    assert.equal(created.status, 201);

    const foreignDraft = await request(app)
      .get(`/api/content/${created.body.data.id}`)
      .set('Authorization', authB);

    assert.equal(foreignDraft.status, 403);

    const submitted = await request(app)
      .post(`/api/content/${created.body.data.id}/submit`)
      .set('Authorization', authA)
      .set('If-Match', ifMatch(created.body.data.version))
      .send({});

    assert.equal(submitted.status, 200);

    const reviewable = await request(app)
      .get(`/api/content/${created.body.data.id}`)
      .set('Authorization', authB);

    assert.equal(reviewable.status, 200);
    assert.equal(reviewable.body.data.status, 'submitted');
  });

  it('lista solo las propuestas propias y las enviadas por otros', async () => {
    const location = await createLocation();
    const createdByA = await request(app)
      .post('/api/content')
      .set('Authorization', authA)
      .send({
        locationId: String(location._id),
        proposed: { whatIs: 'Presentación corregida por A.' },
        changeSummary: 'Corrige la presentación de la ficha.',
      });

    await request(app)
      .post('/api/content')
      .set('Authorization', authB)
      .send({
        locationId: String(location._id),
        proposed: { visitorInfo: 'Información práctica corregida por B.' },
        changeSummary: 'Actualiza la información práctica de la ficha.',
      });

    await request(app)
      .post(`/api/content/${createdByA.body.data.id}/submit`)
      .set('Authorization', authA)
      .set('If-Match', ifMatch(createdByA.body.data.version))
      .send({});

    const mineA = await request(app)
      .get('/api/content?scope=mine')
      .set('Authorization', authA);

    assert.equal(mineA.status, 200);
    assert.equal(mineA.body.data.length, 1);
    assert.equal(mineA.body.data[0].id, createdByA.body.data.id);

    const mineB = await request(app)
      .get('/api/content?scope=mine')
      .set('Authorization', authB);

    assert.equal(mineB.status, 200);
    assert.equal(mineB.body.data.length, 1);
    assert.notEqual(mineB.body.data[0].id, createdByA.body.data.id);

    const reviewB = await request(app)
      .get('/api/content?scope=review')
      .set('Authorization', authB);

    assert.equal(reviewB.status, 200);
    assert.equal(reviewB.body.data.length, 1);
    assert.equal(reviewB.body.data[0].id, createdByA.body.data.id);
  });
});
