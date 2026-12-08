import assert from 'node:assert/strict';
import { access, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.MONGODB_URI_TEST ??
  'mongodb://127.0.0.1:27018/falconsync_admin_test?replicaSet=falconsyncTest';
process.env.JWT_ACCESS_SECRET =
  'test-access-secret-with-more-than-32-characters';
process.env.JWT_REFRESH_SECRET =
  'test-refresh-secret-with-more-than-32-characters';
process.env.BCRYPT_COST = '10';
process.env.UPLOAD_DIR = path.join(
  os.tmpdir(),
  `falconsync-admin-test-uploads-${process.pid}`,
);

const { default: app } = await import('../index.js');
const { connectDB, disconnectDB } = await import('../databases/db.js');
const { registerVerifiedUser } = await import('./helpers/registerUser.js');
const { config } = await import('../helpers/env.js');
const { default: Adventure } = await import('../databases/models/Adventure.js');
const { default: AdventureStop } = await import(
  '../databases/models/AdventureStop.js'
);
const { default: AuditLog } = await import('../databases/models/AuditLog.js');
const { default: CheckIn } = await import('../databases/models/CheckIn.js');
const { default: Location } = await import('../databases/models/Location.js');
const { default: RefreshSession } = await import(
  '../databases/models/RefreshSession.js'
);
const { default: User } = await import('../databases/models/User.js');
const { ensureAdmin } = await import('../microservices/adminBootstrap.js');

const ADMIN_EMAIL = 'admin@admin-test.local';
const ADMIN_PASSWORD = 'AdminSegura12345';
const USER_PASSWORD = 'UsuarioSegura123';
const PNG_PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

let adminToken;
let userToken;

function poiPayload(overrides = {}) {
  return {
    title: 'Casa de Prueba',
    category: 'architecture',
    description:
      'Inmueble de prueba con una descripción suficientemente extensa.',
    address: 'Casco histórico de Coro, municipio Miranda',
    circuits: ['casco-historico'],
    tags: ['colonial'],
    latitude: 11.4075,
    longitude: -69.6778,
    coordinateSource: 'Google Maps, Plus Code de prueba',
    coordinateVerifiedAt: '2026-11-01T00:00:00.000Z',
    verificationLevel: 'single-source',
    isProvisional: false,
    status: 'published',
    ...overrides,
  };
}

function asAdmin(requestBuilder) {
  return requestBuilder.set('Authorization', `Bearer ${adminToken}`);
}

async function login(email, password) {
  const response = await request(app)
    .post('/api/auth/login')
    .send({ email, password });

  assert.equal(response.status, 200);
  return response.body.data.accessToken;
}

async function createLocation(overrides = {}) {
  const response = await asAdmin(
    request(app).post('/api/admin/locations'),
  ).send(poiPayload(overrides));

  assert.equal(response.status, 201, JSON.stringify(response.body));
  return response.body.data;
}

describe('Administración de POI', () => {
  before(async () => {
    await connectDB();
    await Promise.all([
      User.init(),
      RefreshSession.init(),
      Location.init(),
      AuditLog.init(),
      CheckIn.init(),
      Adventure.init(),
      AdventureStop.init(),
    ]);
    await Promise.all([
      User.deleteMany({}),
      RefreshSession.deleteMany({}),
      Location.deleteMany({}),
      AuditLog.deleteMany({}),
      CheckIn.deleteMany({}),
      Adventure.deleteMany({}),
      AdventureStop.deleteMany({}),
    ]);

    const admin = await ensureAdmin({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      name: 'Admin de Pruebas',
    });

    await User.updateOne(
      { _id: admin.user._id },
      { $set: { mustChangePassword: false } },
    );

    adminToken = await login(ADMIN_EMAIL, ADMIN_PASSWORD);

    const registered = await registerVerifiedUser(app, {
      name: 'Usuario',
      surname: 'Pruebas',
      email: 'usuario@admin-test.local',
      password: USER_PASSWORD,
    });

    userToken = registered.accessToken;
  });

  beforeEach(async () => {
    await Promise.all([
      Location.deleteMany({}),
      AuditLog.deleteMany({}),
      CheckIn.deleteMany({}),
      Adventure.deleteMany({}),
      AdventureStop.deleteMany({}),
    ]);
  });

  after(async () => {
    await Promise.all([
      User.deleteMany({}),
      RefreshSession.deleteMany({}),
      Location.deleteMany({}),
      AuditLog.deleteMany({}),
      CheckIn.deleteMany({}),
      Adventure.deleteMany({}),
      AdventureStop.deleteMany({}),
    ]);
    await disconnectDB();
    await rm(config.uploads.dir, { recursive: true, force: true });
  });

  it('exige autenticación y rol admin', async () => {
    const anonymous = await request(app).get('/api/admin/locations');
    assert.equal(anonymous.status, 401);
    assert.equal(anonymous.body.error.code, 'AUTHENTICATION_REQUIRED');

    const regularUser = await request(app)
      .get('/api/admin/locations')
      .set('Authorization', `Bearer ${userToken}`);
    assert.equal(regularUser.status, 403);
    assert.equal(regularUser.body.error.code, 'FORBIDDEN');
  });

  it('devuelve un resumen con estados y actividad reciente', async () => {
    await createLocation();

    const response = await asAdmin(request(app).get('/api/admin/summary'));

    assert.equal(response.status, 200);
    assert.equal(response.body.data.locations, 1);
    assert.deepEqual(response.body.data.locationsByStatus, {
      published: 1,
      draft: 0,
      archived: 0,
    });
    assert.equal(response.body.data.recentActivity.length, 1);
    assert.equal(
      response.body.data.recentActivity[0].action,
      'location.created',
    );
    assert.equal(response.body.data.tourism.totalCheckIns, 0);
    assert.equal(response.body.data.tourism.checkInsLast30Days, 0);
    assert.equal(response.body.data.tourism.uniqueVisitorsLast30Days, 0);
    assert.equal(response.body.data.tourism.visitsByDay.length, 30);
    assert.deepEqual(response.body.data.tourism.topLocationsLast30Days, []);
    assert.deepEqual(response.body.data.contentReview, {
      draftLocations: 0,
      provisionalLocations: 0,
      unverifiedLocations: 0,
      draftAdventures: 0,
    });
  });

  it('resume visitas recientes por día, visitantes únicos y lugares más visitados', async () => {
    const popular = await createLocation({ title: 'Catedral Visitada' });
    const other = await createLocation({
      title: 'Casa Visitada',
      status: 'published',
      slug: 'casa-visitada',
    });
    const recent = new Date();
    recent.setUTCHours(12, 0, 0, 0);

    await CheckIn.create([
      {
        user: (await User.findOne({ email: 'usuario@admin-test.local' }))._id,
        location: popular.id,
        coordinates: { type: 'Point', coordinates: [-69.6778, 11.4075] },
        distanceMeters: 10,
        tokenVersion: 0,
        createdAt: recent,
      },
      {
        user: (await User.findOne({ email: 'admin@admin-test.local' }))._id,
        location: popular.id,
        coordinates: { type: 'Point', coordinates: [-69.6778, 11.4075] },
        distanceMeters: 10,
        tokenVersion: 0,
        createdAt: recent,
      },
      {
        user: (await User.findOne({ email: 'usuario@admin-test.local' }))._id,
        location: other.id,
        coordinates: { type: 'Point', coordinates: [-69.6778, 11.4075] },
        distanceMeters: 10,
        tokenVersion: 0,
        createdAt: recent,
      },
    ]);
    await CheckIn.create({
      user: (await User.findOne({ email: 'admin@admin-test.local' }))._id,
      location: other.id,
      coordinates: { type: 'Point', coordinates: [-69.6778, 11.4075] },
      distanceMeters: 10,
      tokenVersion: 0,
      createdAt: new Date(recent.getTime() - 31 * 24 * 60 * 60 * 1000),
    });

    const response = await asAdmin(request(app).get('/api/admin/summary'));

    assert.equal(response.status, 200);
    assert.equal(response.body.data.tourism.totalCheckIns, 4);
    assert.equal(response.body.data.tourism.checkInsLast30Days, 3);
    assert.equal(response.body.data.tourism.uniqueVisitorsLast30Days, 2);
    assert.deepEqual(
      response.body.data.tourism.topLocationsLast30Days.map((location) => [
        location.title,
        location.visits,
      ]),
      [
        ['Catedral Visitada', 2],
        ['Casa Visitada', 1],
      ],
    );
    assert.equal(
      response.body.data.tourism.visitsByDay.at(-1).visits,
      3,
    );
  });

  it('incluye ubicaciones publicadas sin verificación completa en las alertas editoriales', async () => {
    await createLocation({
      title: 'Ubicación por revisar',
      slug: 'ubicacion-por-revisar',
      verificationLevel: 'unverified',
    });

    const response = await asAdmin(request(app).get('/api/admin/summary'));

    assert.equal(response.status, 200);
    assert.equal(response.body.data.contentReview.unverifiedLocations, 1);
  });

  it('lista usuarios paginados y limita los campos expuestos al administrador', async () => {
    const response = await asAdmin(
      request(app).get(
        '/api/admin/users?q=usuario%40admin-test.local&role=user&active=true&page=1&limit=1',
      ),
    );

    assert.equal(response.status, 200);
    assert.equal(response.body.meta.total, 1);
    assert.equal(response.body.meta.limit, 1);
    assert.equal(response.body.data.length, 1);
    assert.equal(response.body.data[0].email, 'usuario@admin-test.local');
    assert.equal(response.body.data[0].role, 'user');
    assert.equal('passwordHash' in response.body.data[0], false);
    assert.equal('tokenVersion' in response.body.data[0], false);
    assert.deepEqual(Object.keys(response.body.data[0]).sort(), [
      'createdAt',
      'email',
      'id',
      'isActive',
      'lastLoginAt',
      'name',
      'role',
      'surname',
      'username',
    ]);
  });

  it('protege el listado de usuarios y valida sus filtros', async () => {
    const anonymous = await request(app).get('/api/admin/users');
    assert.equal(anonymous.status, 401);

    const regularUser = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${userToken}`);
    assert.equal(regularUser.status, 403);

    const invalidFilter = await asAdmin(
      request(app).get('/api/admin/users?active=maybe'),
    );
    assert.equal(invalidFilter.status, 400);
    assert.equal(invalidFilter.body.error.code, 'VALIDATION_ERROR');
  });

  it('crea un POI, genera el slug y registra auditoría', async () => {
    const location = await createLocation({
      title: 'Catedral de Prueba',
      latitude: 11.4075246,
      longitude: -69.6778073,
    });

    assert.equal(location.slug, 'catedral-de-prueba');
    assert.equal(location.status, 'published');
    assert.deepEqual(location.location.coordinates, [
      -69.6778073, 11.4075246,
    ]);

    const stored = await Location.findById(location.id);
    assert.ok(stored);
    assert.ok(stored.createdBy);
    assert.ok(stored.updatedBy);

    const audit = await asAdmin(request(app).get('/api/admin/audit'));
    assert.equal(audit.status, 200);
    assert.equal(audit.body.data[0].action, 'location.created');
    assert.equal(audit.body.data[0].entityId, location.id);
  });

  it('guarda y publica contenido editorial y valida sus fuentes', async () => {
    const location = await createLocation({
      whatIs: 'Presentación ampliada del lugar con contexto patrimonial.',
      historicalStory: 'Relato histórico con referencias documentadas.',
      contentReviewedAt: '2026-11-26',
      interestingFacts: ['Primer dato de interés.', 'Segundo dato de interés.'],
      visitorInfo: 'El acceso está sujeto al horario del recinto.',
      contentSources: ['https://example.org/historia-del-lugar'],
    });

    const publicDetail = await request(app).get(
      `/api/locations/${location.slug}`,
    );

    assert.equal(publicDetail.status, 200);
    assert.equal(
      publicDetail.body.data.whatIs,
      'Presentación ampliada del lugar con contexto patrimonial.',
    );
    assert.equal(
      publicDetail.body.data.historicalStory,
      'Relato histórico con referencias documentadas.',
    );
    assert.ok(publicDetail.body.data.contentReviewedAt);
    assert.deepEqual(publicDetail.body.data.interestingFacts, [
      'Primer dato de interés.',
      'Segundo dato de interés.',
    ]);
    assert.equal(
      publicDetail.body.data.visitorInfo,
      'El acceso está sujeto al horario del recinto.',
    );
    assert.deepEqual(publicDetail.body.data.contentSources, [
      'https://example.org/historia-del-lugar',
    ]);

    const invalid = await asAdmin(
      request(app).post('/api/admin/locations'),
    ).send(
      poiPayload({
        title: 'Fuentes Inválidas',
        contentSources: ['javascript:alert(1)'],
      }),
    );

    assert.equal(invalid.status, 400);
    assert.equal(invalid.body.error.code, 'VALIDATION_ERROR');
    assert.ok(
      invalid.body.error.details.some((detail) =>
        detail.includes('URL http o https'),
      ),
    );
  });

  it('permite excluir un POI del catálogo público sin archivarlo', async () => {
    const hidden = await createLocation({
      title: 'Comercio Interno',
      status: 'draft',
      isProvisional: true,
      coordinateVerifiedAt: null,
      isCatalogVisible: false,
    });

    assert.equal(hidden.isCatalogVisible, false);

    const updated = await asAdmin(
      request(app).patch(`/api/admin/locations/${hidden.id}`),
    ).send({ isCatalogVisible: true });

    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.isCatalogVisible, true);
  });

  it('rechaza coordenadas fuera de Falcón y datos inválidos', async () => {
    const outside = await asAdmin(
      request(app).post('/api/admin/locations'),
    ).send(poiPayload({ latitude: 10.4806, longitude: -66.9036 }));

    assert.equal(outside.status, 400);
    assert.equal(outside.body.error.code, 'VALIDATION_ERROR');
    assert.ok(
      outside.body.error.details.some((detail) =>
        detail.includes('estado Falcón'),
      ),
    );

    const invalidCategory = await asAdmin(
      request(app).post('/api/admin/locations'),
    ).send(poiPayload({ category: 'inventada' }));

    assert.equal(invalidCategory.status, 400);

    const unsafeImage = await asAdmin(
      request(app).post('/api/admin/locations'),
    ).send(poiPayload({ images: ['javascript:alert(1)'] }));

    assert.equal(unsafeImage.status, 400);
  });

  it('rechaza publicar un POI provisional o sin fecha de verificación', async () => {
    const provisional = await asAdmin(
      request(app).post('/api/admin/locations'),
    ).send(
      poiPayload({
        title: 'Casa Provisional',
        isProvisional: true,
        status: 'published',
      }),
    );

    assert.equal(provisional.status, 400);
    assert.equal(provisional.body.error.code, 'VALIDATION_ERROR');
    assert.ok(
      provisional.body.error.details.some((detail) =>
        detail.includes('provisional'),
      ),
    );

    const withoutDate = await asAdmin(
      request(app).post('/api/admin/locations'),
    ).send(
      poiPayload({
        title: 'Casa Sin Fecha',
        coordinateVerifiedAt: null,
        status: 'published',
      }),
    );

    assert.equal(withoutDate.status, 400);
    assert.equal(withoutDate.body.error.code, 'VALIDATION_ERROR');
    assert.ok(
      withoutDate.body.error.details.some((detail) =>
        detail.includes('fecha de verificación'),
      ),
    );

    const draft = await createLocation({
      title: 'Casa En Borrador',
      status: 'draft',
      isProvisional: true,
      coordinateVerifiedAt: null,
    });

    const publishDraft = await asAdmin(
      request(app).patch(`/api/admin/locations/${draft.id}`),
    ).send({ status: 'published' });

    assert.equal(publishDraft.status, 400);
    assert.equal(publishDraft.body.error.code, 'VALIDATION_ERROR');

    const published = await createLocation({ title: 'Casa Publicada' });
    const clearDate = await asAdmin(
      request(app).patch(`/api/admin/locations/${published.id}`),
    ).send({ coordinateVerifiedAt: null });

    assert.equal(clearDate.status, 400);
    assert.equal(clearDate.body.error.code, 'VALIDATION_ERROR');
  });

  it('rechaza slugs duplicados', async () => {
    await createLocation();

    const duplicate = await asAdmin(
      request(app).post('/api/admin/locations'),
    ).send(poiPayload({ title: 'Otra Casa', slug: 'casa-de-prueba' }));

    assert.equal(duplicate.status, 409);
    assert.equal(duplicate.body.error.code, 'DUPLICATE_SLUG');
  });

  it('lista, busca y filtra por estado, categoría, circuito y etiqueta', async () => {
    await createLocation({ title: 'Casa de Prueba', status: 'published' });
    await createLocation({
      title: 'Plaza de Prueba',
      slug: 'plaza-de-prueba',
      category: 'urban',
      circuits: ['espacios-urbanos'],
      tags: ['family'],
      status: 'draft',
    });

    const published = await asAdmin(
      request(app).get('/api/admin/locations?status=published'),
    );
    assert.equal(published.body.meta.total, 1);
    assert.equal(published.body.data[0].slug, 'casa-de-prueba');

    const search = await asAdmin(
      request(app).get('/api/admin/locations?q=plaza'),
    );
    assert.equal(search.body.meta.total, 1);
    assert.equal(search.body.data[0].title, 'Plaza de Prueba');

    const urban = await asAdmin(
      request(app).get('/api/admin/locations?category=urban'),
    );
    assert.equal(urban.body.meta.total, 1);

    const byCircuit = await asAdmin(
      request(app).get('/api/admin/locations?circuit=espacios-urbanos'),
    );
    assert.equal(byCircuit.body.meta.total, 1);
    assert.equal(byCircuit.body.data[0].slug, 'plaza-de-prueba');

    const byTag = await asAdmin(
      request(app).get('/api/admin/locations?tag=family'),
    );
    assert.equal(byTag.body.meta.total, 1);

    const invalidCircuit = await asAdmin(
      request(app).get('/api/admin/locations?circuit=inventado'),
    );
    assert.equal(invalidCircuit.status, 400);
    assert.equal(invalidCircuit.body.error.code, 'VALIDATION_ERROR');

    const invalidTag = await asAdmin(
      request(app).get('/api/admin/locations?tag=inventada'),
    );
    assert.equal(invalidTag.status, 400);
    assert.equal(invalidTag.body.error.code, 'VALIDATION_ERROR');
  });

  it('actualiza un POI, guarda el cambio y audita los campos', async () => {
    const location = await createLocation({ status: 'draft' });

    const response = await asAdmin(
      request(app).patch(`/api/admin/locations/${location.id}`),
    ).send({
      title: 'Casa Actualizada',
      status: 'published',
    });

    assert.equal(response.status, 200);
    assert.equal(response.body.data.title, 'Casa Actualizada');
    assert.equal(response.body.data.status, 'published');
    assert.equal(response.body.data.conservationStatus, 'unknown');

    const audit = await AuditLog.findOne({
      action: 'location.updated',
      entityId: location.id,
    });
    assert.ok(audit);
    assert.deepEqual(audit.metadata.changedFields.sort(), [
      'status',
      'title',
    ]);
  });

  it('solo actualiza el estado de conservación mediante una inspección verificada', async () => {
    const location = await createLocation();

    const response = await asAdmin(
      request(app).patch(`/api/admin/locations/${location.id}`),
    ).send({ conservationStatus: 'fair' });

    assert.equal(response.status, 400);
    assert.equal(response.body.error.code, 'VALIDATION_ERROR');
    assert.equal(
      response.body.error.details[0],
      'El estado de conservación solo puede actualizarse desde una inspección verificada',
    );

    const unchanged = await Location.findById(location.id);
    assert.equal(unchanged.conservationStatus, 'unknown');
  });

  it('archiva con borrado lógico, oculta del API público y restaura', async () => {
    const location = await createLocation();

    const deleted = await asAdmin(
      request(app).delete(`/api/admin/locations/${location.id}`),
    );

    assert.equal(deleted.status, 200);
    assert.equal(deleted.body.data.status, 'archived');
    assert.ok(deleted.body.data.deletedAt);

    const publicList = await request(app).get('/api/locations');
    assert.equal(publicList.body.meta.total, 0);

    const publicDetail = await request(app).get(
      `/api/locations/${location.slug}`,
    );
    assert.equal(publicDetail.status, 404);

    const archived = await asAdmin(
      request(app).get('/api/admin/locations?status=archived'),
    );
    assert.equal(archived.body.meta.total, 1);

    const blockedEdit = await asAdmin(
      request(app).patch(`/api/admin/locations/${location.id}`),
    ).send({ title: 'No debería guardarse' });
    assert.equal(blockedEdit.status, 409);
    assert.equal(blockedEdit.body.error.code, 'LOCATION_ARCHIVED');

    const restored = await asAdmin(
      request(app).post(`/api/admin/locations/${location.id}/restore`),
    );
    assert.equal(restored.status, 200);
    assert.equal(restored.body.data.status, 'draft');
    assert.equal(restored.body.data.deletedAt, null);

    const publicAfterRestore = await request(app).get('/api/locations');
    assert.equal(publicAfterRestore.body.meta.total, 0);
  });

  it('sube, sirve y elimina una imagen validada', async () => {
    const location = await createLocation();

    const uploaded = await asAdmin(
      request(app)
        .post(`/api/admin/locations/${location.id}/images`)
        .attach('image', PNG_PIXEL, {
          filename: 'pixel.png',
          contentType: 'image/png',
        }),
    );

    assert.equal(uploaded.status, 201, JSON.stringify(uploaded.body));
    assert.equal(uploaded.body.data.images.length, 1);
    assert.match(
      uploaded.body.data.images[0],
      /^\/api\/uploads\/locations\/[A-Za-z0-9._-]+\.png$/,
    );

    const imageUrl = uploaded.body.data.images[0];
    const relativePath = imageUrl.replace('/api/uploads/', '');
    await access(path.join(config.uploads.dir, relativePath));

    const served = await request(app).get(imageUrl);
    assert.equal(served.status, 200);
    assert.match(served.headers['content-type'], /image\/png/);

    const removed = await asAdmin(
      request(app)
        .delete(`/api/admin/locations/${location.id}/images`)
        .send({ url: imageUrl }),
    );

    assert.equal(removed.status, 200);
    assert.deepEqual(removed.body.data.images, []);
    await assert.rejects(access(path.join(config.uploads.dir, relativePath)));
  });

  it('rechaza archivos que no son imágenes reales', async () => {
    const location = await createLocation();

    const fake = await asAdmin(
      request(app)
        .post(`/api/admin/locations/${location.id}/images`)
        .attach('image', Buffer.from('esto no es una imagen'), {
          filename: 'falsa.png',
          contentType: 'image/png',
        }),
    );

    assert.equal(fake.status, 400);
    assert.equal(fake.body.error.code, 'INVALID_IMAGE');

    const wrongType = await asAdmin(
      request(app)
        .post(`/api/admin/locations/${location.id}/images`)
        .attach('image', Buffer.from('texto'), {
          filename: 'nota.txt',
          contentType: 'text/plain',
        }),
    );

    assert.equal(wrongType.status, 400);
    assert.equal(wrongType.body.error.code, 'INVALID_IMAGE_TYPE');
  });
});
