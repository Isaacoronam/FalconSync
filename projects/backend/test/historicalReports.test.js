import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.MONGODB_URI_TEST ??
  'mongodb://127.0.0.1:27018/falconsync_historical_reports_test?replicaSet=falconsyncTest';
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
const { default: HistoricalReport } = await import(
  '../databases/models/HistoricalReport.js'
);
const { default: Location } = await import('../databases/models/Location.js');
const { default: LoginAttempt } = await import(
  '../databases/models/LoginAttempt.js'
);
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
    LoginAttempt.deleteMany({}),
    HistoricalReport.deleteMany({}),
    ContentProposal.deleteMany({}),
    Location.deleteMany({}),
    AuditLog.deleteMany({}),
    Notification.deleteMany({}),
  ]);
}

async function createUser(email, role = 'user') {
  return User.create({
    name: `Persona ${role}`,
    surname: 'Documental',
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
    title: `Casa documental ${locationSequence}`,
    slug: `casa-documental-${locationSequence}-${Date.now()}`,
    category: 'architecture',
    description: 'Ficha publicada de prueba para reportes documentales.',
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

async function createReport(auth, location, overrides = {}) {
  const response = await request(app)
    .post('/api/historical-reports')
    .set('Authorization', auth)
    .send({
      locationId: String(location._id),
      category: 'date',
      title: 'Fecha histórica por verificar',
      description:
        'La fecha publicada no coincide con la fuente citada en la ficha.',
      priority: 'normal',
      sourceRefs: [
        {
          title: 'Fuente de contraste',
          url: 'https://example.org/fuente-de-contraste',
          author: 'Archivo local',
          publisher: 'Academia de Historia',
        },
      ],
      ...overrides,
    });

  assert.equal(response.status, 201, JSON.stringify(response.body));
  return response.body.data;
}

async function reviewReport(
  auth,
  report,
  decision = 'accept',
  comment = 'Procede revisar la ficha con la fuente aportada.',
) {
  return request(app)
    .post(`/api/historical-reports/${report.id}/review`)
    .set('Authorization', auth)
    .set('If-Match', ifMatch(report.version))
    .send({ decision, comment });
}

async function createProposal(auth, location, reportId, overrides = {}) {
  const response = await request(app)
    .post('/api/content')
    .set('Authorization', auth)
    .send({
      locationId: String(location._id),
      historicalReportId: reportId,
      proposed: {
        historicalStory: 'Historia corregida con la fuente contrastada.',
      },
      changeSummary: 'Corrige la historia según el reporte documental.',
      ...overrides,
    });

  assert.equal(response.status, 201, JSON.stringify(response.body));
  return response.body.data;
}

async function submitProposal(auth, proposal) {
  const response = await request(app)
    .post(`/api/content/${proposal.id}/submit`)
    .set('Authorization', auth)
    .set('If-Match', ifMatch(proposal.version))
    .send({});

  assert.equal(response.status, 200, JSON.stringify(response.body));
  return response.body.data;
}

async function reviewProposal(auth, proposal, decision = 'approve', comment = '') {
  return request(app)
    .post(`/api/content/${proposal.id}/review`)
    .set('Authorization', auth)
    .set('If-Match', ifMatch(proposal.version))
    .send({ decision, comment });
}

describe('Reportes histórico-documentales del historiador', () => {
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
      LoginAttempt.init(),
      HistoricalReport.init(),
      ContentProposal.init(),
      Location.init(),
      AuditLog.init(),
      Notification.init(),
    ]);
  });

  beforeEach(async () => {
    await clearTestData();
    historianA = await createUser('historian-a@documental.local', 'historian');
    historianB = await createUser('historian-b@documental.local', 'historian');
    inspector = await createUser('inspector@documental.local', 'inspector');
    admin = await createUser('admin@documental.local', 'admin');
    authA = await authorizationFor(historianA.email);
    authB = await authorizationFor(historianB.email);
  });

  after(async () => {
    await clearTestData();
    await disconnectDB();
  });

  it('crea un reporte y lo lista en la bandeja propia', async () => {
    const location = await createLocation();

    const report = await createReport(authA, location);

    assert.equal(report.status, 'open');
    assert.equal(report.version, 0);
    assert.equal(report.location.title, location.title);
    assert.equal(report.author.name, historianA.name);
    assert.equal(report.sourceRefs.length, 1);

    const list = await request(app)
      .get('/api/historical-reports?scope=mine')
      .set('Authorization', authA);

    assert.equal(list.status, 200, JSON.stringify(list.body));
    assert.equal(list.body.data.length, 1);
    assert.equal(list.body.data[0].id, report.id);
    assert.equal(list.body.meta.scope, 'mine');
  });

  it('valida el destino publicado, la categoría y los campos', async () => {
    const published = await createLocation();
    const draft = await createLocation({ status: 'draft' });

    const missingLocation = await request(app)
      .post('/api/historical-reports')
      .set('Authorization', authA)
      .send({
        category: 'date',
        title: 'Fecha por verificar',
        description: 'La fecha publicada requiere una revisión documental.',
      });
    assert.equal(missingLocation.status, 422);

    const draftLocation = await request(app)
      .post('/api/historical-reports')
      .set('Authorization', authA)
      .send({
        locationId: String(draft._id),
        category: 'date',
        title: 'Fecha por verificar',
        description: 'La fecha publicada requiere una revisión documental.',
      });
    assert.equal(draftLocation.status, 409);
    assert.equal(draftLocation.body.error.code, 'LOCATION_NOT_PUBLISHED');

    const invalidCategory = await request(app)
      .post('/api/historical-reports')
      .set('Authorization', authA)
      .send({
        locationId: String(published._id),
        category: 'inventada',
        title: 'Fecha por verificar',
        description: 'La fecha publicada requiere una revisión documental.',
      });
    assert.equal(invalidCategory.status, 422);

    const shortDescription = await request(app)
      .post('/api/historical-reports')
      .set('Authorization', authA)
      .send({
        locationId: String(published._id),
        category: 'date',
        title: 'Fecha por verificar',
        description: 'Corta',
      });
    assert.equal(shortDescription.status, 422);

    const tooManySources = await request(app)
      .post('/api/historical-reports')
      .set('Authorization', authA)
      .send({
        locationId: String(published._id),
        category: 'date',
        title: 'Fecha por verificar',
        description: 'La fecha publicada requiere una revisión documental.',
        sourceRefs: Array.from({ length: 6 }, (_, index) => ({
          title: `Fuente ${index}`,
          url: `https://example.org/fuente-${index}`,
        })),
      });
    assert.equal(tooManySources.status, 422);

    const invalidUrl = await request(app)
      .post('/api/historical-reports')
      .set('Authorization', authA)
      .send({
        locationId: String(published._id),
        category: 'date',
        title: 'Fecha por verificar',
        description: 'La fecha publicada requiere una revisión documental.',
        sourceRefs: [{ title: 'Fuente', url: 'no-es-una-url' }],
      });
    assert.equal(invalidUrl.status, 422);
  });

  it('impide que el autor revise su propio reporte', async () => {
    const location = await createLocation();
    const report = await createReport(authA, location);

    const selfReview = await reviewReport(authA, report);

    assert.equal(selfReview.status, 403, JSON.stringify(selfReview.body));
    assert.equal(selfReview.body.error.code, 'SELF_REVIEW_FORBIDDEN');

    const accepted = await reviewReport(authB, report);

    assert.equal(accepted.status, 200, JSON.stringify(accepted.body));
    assert.equal(accepted.body.data.status, 'accepted');
    assert.equal(accepted.body.data.reviewer.name, historianB.name);
  });

  it('rechaza con motivo y permite reabrir el reporte al editarlo', async () => {
    const location = await createLocation();
    const report = await createReport(authA, location);

    const rejected = await reviewReport(
      authB,
      report,
      'reject',
      'La fuente aportada no cubre la fecha publicada.',
    );

    assert.equal(rejected.status, 200, JSON.stringify(rejected.body));
    assert.equal(rejected.body.data.status, 'rejected');
    assert.equal(rejected.body.data.version, 1);

    const edited = await request(app)
      .patch(`/api/historical-reports/${report.id}`)
      .set('Authorization', authA)
      .set('If-Match', ifMatch(1))
      .send({
        description:
          'La fecha publicada no coincide con la fuente citada; se aporta una segunda fuente.',
        sourceRefs: [
          {
            title: 'Fuente corregida',
            url: 'https://example.org/fuente-corregida',
          },
        ],
      });

    assert.equal(edited.status, 200, JSON.stringify(edited.body));
    assert.equal(edited.body.data.status, 'open');
    assert.equal(edited.body.data.version, 2);
    assert.equal(edited.body.data.reviewer, null);

    const staleEdit = await request(app)
      .patch(`/api/historical-reports/${report.id}`)
      .set('Authorization', authA)
      .set('If-Match', ifMatch(1))
      .send({ title: 'Otro título documental' });

    assert.equal(staleEdit.status, 409);
    assert.equal(staleEdit.body.error.code, 'VERSION_CONFLICT');
  });

  it('separa la bandeja propia de la cola de revisión', async () => {
    const first = await createLocation();
    const second = await createLocation();
    const third = await createLocation();

    const ownFirst = await createReport(authA, first);
    await createReport(authA, second);
    const foreign = await createReport(authB, third);

    const mine = await request(app)
      .get('/api/historical-reports?scope=mine')
      .set('Authorization', authA);
    assert.equal(mine.status, 200);
    assert.equal(mine.body.data.length, 2);

    const reviewA = await request(app)
      .get('/api/historical-reports?scope=review')
      .set('Authorization', authA);
    assert.equal(reviewA.status, 200);
    assert.equal(reviewA.body.data.length, 1);
    assert.equal(reviewA.body.data[0].id, foreign.id);

    const accepted = await reviewReport(authA, foreign);
    assert.equal(accepted.status, 200);

    const reviewB = await request(app)
      .get('/api/historical-reports?scope=review')
      .set('Authorization', authB);
    assert.equal(reviewB.status, 200);
    assert.equal(reviewB.body.data.length, 2);
    assert.ok(reviewB.body.data.some((item) => item.id === ownFirst.id));
  });

  it('bloquea a inspector y admin fuera del dominio documental', async () => {
    const location = await createLocation();
    const report = await createReport(authA, location);

    for (const email of [inspector.email, admin.email]) {
      const auth = await authorizationFor(email);

      const list = await request(app)
        .get('/api/historical-reports')
        .set('Authorization', auth);
      assert.equal(list.status, 403);

      const create = await request(app)
        .post('/api/historical-reports')
        .set('Authorization', auth)
        .send({
          locationId: String(location._id),
          category: 'date',
          title: 'Intento fuera de rol',
          description: 'Este rol no debe crear reportes documentales.',
        });
      assert.equal(create.status, 403);

      const review = await request(app)
        .post(`/api/historical-reports/${report.id}/review`)
        .set('Authorization', auth)
        .set('If-Match', ifMatch(report.version))
        .send({ decision: 'accept', comment: '' });
      assert.equal(review.status, 403);
    }
  });

  it('resuelve el reporte al aprobar la propuesta editorial vinculada', async () => {
    const location = await createLocation();
    const report = await createReport(authA, location);

    const accepted = await reviewReport(authB, report);
    assert.equal(accepted.status, 200, JSON.stringify(accepted.body));

    const proposal = await createProposal(authA, location, report.id);
    assert.equal(proposal.historicalReportId, report.id);
    assert.equal(proposal.historicalReport.title, report.title);

    const submitted = await submitProposal(authA, proposal);
    const approved = await reviewProposal(
      authB,
      submitted,
      'approve',
      'La fuente confirma la corrección.',
    );

    assert.equal(approved.status, 200, JSON.stringify(approved.body));
    assert.equal(approved.body.data.status, 'approved');
    assert.equal(approved.body.data.historicalReportId, report.id);

    const resolved = await request(app)
      .get(`/api/historical-reports/${report.id}`)
      .set('Authorization', authA);

    assert.equal(resolved.status, 200, JSON.stringify(resolved.body));
    assert.equal(resolved.body.data.status, 'resolved');
    assert.equal(resolved.body.data.contentProposalId, proposal.id);
    assert.ok(resolved.body.data.resolvedAt);

    const auditActions = await AuditLog.find({
      entityType: 'HistoricalReport',
      entityId: report.id,
    }).distinct('action');
    assert.ok(auditActions.includes('historical_report.resolved'));

    const notification = await waitForNotification({
      userId: historianA._id,
      type: 'historical_report.resolved',
    });
    assert.ok(notification, 'Debe existir una notificación de resolución');
  });

  it('no resuelve el reporte si la propuesta se rechaza y permite rehacerla', async () => {
    const location = await createLocation();
    const report = await createReport(authA, location);
    const accepted = await reviewReport(authB, report);
    assert.equal(accepted.status, 200);

    const firstProposal = await createProposal(authA, location, report.id, {
      proposed: { historicalStory: 'Primera corrección documental.' },
    });
    const firstSubmitted = await submitProposal(authA, firstProposal);
    const rejected = await reviewProposal(
      authB,
      firstSubmitted,
      'reject',
      'La corrección no cita la fuente aportada en el reporte.',
    );

    assert.equal(rejected.status, 200, JSON.stringify(rejected.body));
    assert.equal(rejected.body.data.status, 'rejected');

    const stillAccepted = await request(app)
      .get(`/api/historical-reports/${report.id}`)
      .set('Authorization', authA);
    assert.equal(stillAccepted.status, 200);
    assert.equal(stillAccepted.body.data.status, 'accepted');

    const secondProposal = await createProposal(authA, location, report.id, {
      proposed: { historicalStory: 'Segunda corrección con la fuente citada.' },
    });
    const secondSubmitted = await submitProposal(authA, secondProposal);
    const approved = await reviewProposal(authB, secondSubmitted, 'approve');

    assert.equal(approved.status, 200, JSON.stringify(approved.body));
    assert.equal(approved.body.data.status, 'approved');

    const resolved = await request(app)
      .get(`/api/historical-reports/${report.id}`)
      .set('Authorization', authA);
    assert.equal(resolved.body.data.status, 'resolved');
    assert.equal(resolved.body.data.contentProposalId, secondProposal.id);
  });

  it('no vincula propuestas a reportes rechazados ni a otro punto de interés', async () => {
    const locationA = await createLocation();
    const locationB = await createLocation();
    const rejectedReport = await createReport(authA, locationA);
    const rejection = await reviewReport(
      authB,
      rejectedReport,
      'reject',
      'El reporte no aporta una fuente suficiente.',
    );
    assert.equal(rejection.status, 200);

    const notLinkable = await request(app)
      .post('/api/content')
      .set('Authorization', authA)
      .send({
        locationId: String(locationA._id),
        historicalReportId: rejectedReport.id,
        proposed: { historicalStory: 'Corrección no permitida.' },
        changeSummary: 'Intento de vincular un reporte rechazado.',
      });

    assert.equal(notLinkable.status, 409, JSON.stringify(notLinkable.body));
    assert.equal(
      notLinkable.body.error.code,
      'HISTORICAL_REPORT_NOT_LINKABLE',
    );

    const acceptedReport = await createReport(authA, locationB);
    const accepted = await reviewReport(authB, acceptedReport);
    assert.equal(accepted.status, 200);

    const mismatch = await request(app)
      .post('/api/content')
      .set('Authorization', authA)
      .send({
        locationId: String(locationA._id),
        historicalReportId: acceptedReport.id,
        proposed: { historicalStory: 'Corrección en el lugar equivocado.' },
        changeSummary: 'Intento de vincular un reporte de otro punto de interés.',
      });

    assert.equal(mismatch.status, 409, JSON.stringify(mismatch.body));
    assert.equal(
      mismatch.body.error.code,
      'HISTORICAL_REPORT_LOCATION_MISMATCH',
    );
  });

  it('solo el autor edita su reporte y la auditoría conserva el historial', async () => {
    const location = await createLocation();
    const report = await createReport(authA, location);

    const foreignEdit = await request(app)
      .patch(`/api/historical-reports/${report.id}`)
      .set('Authorization', authB)
      .set('If-Match', ifMatch(report.version))
      .send({ title: 'Título ajeno' });

    assert.equal(foreignEdit.status, 403);

    const edited = await request(app)
      .patch(`/api/historical-reports/${report.id}`)
      .set('Authorization', authA)
      .set('If-Match', ifMatch(report.version))
      .send({ priority: 'high' });

    assert.equal(edited.status, 200, JSON.stringify(edited.body));
    assert.equal(edited.body.data.priority, 'high');

    const auditActions = await AuditLog.find({
      entityType: 'HistoricalReport',
      entityId: report.id,
    }).distinct('action');
    assert.ok(auditActions.includes('historical_report.created'));
    assert.ok(auditActions.includes('historical_report.updated'));
  });
});
