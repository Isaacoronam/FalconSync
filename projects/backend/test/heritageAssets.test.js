import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.MONGODB_URI_TEST ??
  'mongodb://127.0.0.1:27018/falconsync_heritage_assets_test?replicaSet=falconsyncTest';
process.env.JWT_ACCESS_SECRET =
  'test-access-secret-with-more-than-32-characters';
process.env.JWT_REFRESH_SECRET =
  'test-refresh-secret-with-more-than-32-characters';
process.env.BCRYPT_COST = '10';

const { default: app } = await import('../index.js');
const { connectDB, disconnectDB } = await import('../databases/db.js');
const { default: AuditLog } = await import('../databases/models/AuditLog.js');
const { default: HeritageAsset } = await import(
  '../databases/models/HeritageAsset.js'
);
const { default: HeritageAssetVersion } = await import(
  '../databases/models/HeritageAssetVersion.js'
);
const { default: LoginAttempt } = await import(
  '../databases/models/LoginAttempt.js'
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
    HeritageAsset.deleteMany({}),
    HeritageAssetVersion.deleteMany({}),
    AuditLog.deleteMany({}),
  ]);
}

async function createUser(email, role = 'user') {
  return User.create({
    name: `Persona ${role}`,
    surname: 'Patrimonio',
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

let assetSequence = 0;

async function createAsset(overrides = {}) {
  assetSequence += 1;

  return HeritageAsset.create({
    code: `ASSET-${Date.now()}-${assetSequence}`,
    name: `Activo de prueba ${assetSequence}`,
    type: 'building',
    status: 'active',
    geometry: {
      type: 'Point',
      coordinates: [-69.6778, 11.4075],
    },
    sourceRefs: ['https://example.org/fuente'],
    version: 0,
    locationId: new mongoose.Types.ObjectId(),
    createdBy: new mongoose.Types.ObjectId(),
    ...overrides,
  });
}

function ifMatch(version) {
  return `"${version}"`;
}

async function updateAsset(auth, asset, body, version = asset.version ?? 0) {
  return request(app)
    .patch(`/api/heritage-assets/${asset.id ?? asset._id}`)
    .set('Authorization', auth)
    .set('If-Match', ifMatch(version))
    .send(body);
}

describe('Activos patrimoniales versionados', () => {
  let admin;
  let inspector;
  let historian;
  let authAdmin;
  let authInspector;
  let authHistorian;

  before(async () => {
    await connectDB();
    await Promise.all([
      User.init(),
      RefreshSession.init(),
      LoginAttempt.init(),
      HeritageAsset.init(),
      HeritageAssetVersion.init(),
      AuditLog.init(),
    ]);
  });

  beforeEach(async () => {
    await clearTestData();
    admin = await createUser('admin@activos.local', 'admin');
    inspector = await createUser('inspector@activos.local', 'inspector');
    historian = await createUser('historian@activos.local', 'historian');
    authAdmin = await authorizationFor(admin.email);
    authInspector = await authorizationFor(inspector.email);
    authHistorian = await authorizationFor(historian.email);
  });

  after(async () => {
    await clearTestData();
    await disconnectDB();
  });

  it('lista y consulta solo los activos públicos vigentes', async () => {
    const active = await createAsset({ name: 'Activo visible' });
    const archived = await createAsset({
      name: 'Activo archivado',
      status: 'archived',
    });

    const list = await request(app).get('/api/heritage-assets');
    assert.equal(list.status, 200, JSON.stringify(list.body));
    assert.equal(list.body.data.length, 1);
    assert.equal(list.body.data[0].id, String(active._id));

    const detail = await request(app).get(
      `/api/heritage-assets/${active._id}`,
    );
    assert.equal(detail.status, 200, JSON.stringify(detail.body));
    assert.equal(detail.body.data.name, 'Activo visible');
    assert.equal(detail.headers.etag, ifMatch(0));

    const hidden = await request(app).get(
      `/api/heritage-assets/${archived._id}`,
    );
    assert.equal(hidden.status, 404);
  });

  it('edita con versión, snapshot, motivo y auditoría', async () => {
    const asset = await createAsset({ name: 'Nombre original' });

    const updated = await updateAsset(authAdmin, asset, {
      name: 'Nombre corregido',
      address: 'Calle Nueva 123',
      protectionLevel: 'national',
      sourceRefs: [
        'https://example.org/fuente-1',
        'https://example.org/fuente-2',
      ],
      changeReason:
        'Corrige el nombre y la dirección según la ficha oficial verificada.',
    });

    assert.equal(updated.status, 200, JSON.stringify(updated.body));
    assert.equal(updated.body.data.name, 'Nombre corregido');
    assert.equal(updated.body.data.address, 'Calle Nueva 123');
    assert.equal(updated.body.data.protectionLevel, 'national');
    assert.equal(updated.body.data.version, 1);
    assert.equal(updated.headers.etag, ifMatch(1));

    const versions = await request(app)
      .get(`/api/heritage-assets/${asset._id}/versions`)
      .set('Authorization', authAdmin);

    assert.equal(versions.status, 200, JSON.stringify(versions.body));
    assert.equal(versions.body.asset.version, 1);
    assert.equal(versions.body.data.length, 1);
    assert.equal(versions.body.data[0].version, 1);
    assert.deepEqual(versions.body.data[0].changedFields.sort(), [
      'address',
      'name',
      'protectionLevel',
      'sourceRefs',
    ]);
    assert.match(versions.body.data[0].reason, /ficha oficial/);
    assert.equal(versions.body.data[0].actor.name, admin.name);
    assert.equal(
      versions.body.data[0].snapshot.name,
      'Nombre corregido',
    );

    const audit = await AuditLog.findOne({
      entityType: 'HeritageAsset',
      entityId: asset._id,
      action: 'asset.updated',
    });
    assert.ok(audit);
    assert.equal(audit.metadata.previousVersion, 0);
    assert.equal(audit.metadata.version, 1);
    assert.match(audit.metadata.reason, /ficha oficial/);
  });

  it('rechaza versiones desactualizadas, falta de If-Match y ediciones vacías', async () => {
    const asset = await createAsset();

    const stale = await updateAsset(
      authAdmin,
      asset,
      {
        name: 'Nombre nuevo',
        changeReason: 'Corrige el nombre según la fuente oficial.',
      },
      99,
    );
    assert.equal(stale.status, 409);
    assert.equal(stale.body.error.code, 'VERSION_CONFLICT');

    const missingVersion = await request(app)
      .patch(`/api/heritage-assets/${asset._id}`)
      .set('Authorization', authAdmin)
      .send({
        name: 'Nombre nuevo',
        changeReason: 'Corrige el nombre según la fuente oficial.',
      });
    assert.equal(missingVersion.status, 428);
    assert.equal(missingVersion.body.error.code, 'VERSION_REQUIRED');

    const noChanges = await updateAsset(authAdmin, asset, {
      name: asset.name,
      changeReason: 'Intento sin cambios reales en la ficha técnica.',
    });
    assert.equal(noChanges.status, 409);
    assert.equal(noChanges.body.error.code, 'NO_ASSET_CHANGES');
  });

  it('exige motivo y valida los campos técnicos', async () => {
    const asset = await createAsset();

    const noReason = await updateAsset(authAdmin, asset, {
      name: 'Nombre nuevo',
    });
    assert.equal(noReason.status, 422);

    const shortReason = await updateAsset(authAdmin, asset, {
      name: 'Nombre nuevo',
      changeReason: 'Corto',
    });
    assert.equal(shortReason.status, 422);

    const invalidType = await updateAsset(authAdmin, asset, {
      type: 'castillo',
      changeReason: 'Corrige el tipo según la ficha oficial.',
    });
    assert.equal(invalidType.status, 422);

    const invalidPoint = await updateAsset(authAdmin, asset, {
      geometry: { type: 'Point', coordinates: [200, 100] },
      changeReason: 'Corrige la geometría según el levantamiento.',
    });
    assert.equal(invalidPoint.status, 422);

    const invalidUrl = await updateAsset(authAdmin, asset, {
      sourceRefs: ['no-es-una-url'],
      changeReason: 'Corrige las fuentes según la ficha oficial.',
    });
    assert.equal(invalidUrl.status, 422);

    const tooManySources = await updateAsset(authAdmin, asset, {
      sourceRefs: Array.from(
        { length: 11 },
        (_, index) => `https://example.org/fuente-${index}`,
      ),
      changeReason: 'Corrige las fuentes según la ficha oficial.',
    });
    assert.equal(tooManySources.status, 422);
  });

  it('exige una fuente verificable para el estado UNESCO', async () => {
    const asset = await createAsset();

    const withoutSources = await updateAsset(authAdmin, asset, {
      unescoStatus: 'inscribed',
      sourceRefs: [],
      changeReason: 'Intenta declarar UNESCO sin fuente verificable.',
    });
    assert.equal(withoutSources.status, 422);
    assert.equal(withoutSources.body.error.code, 'UNESCO_SOURCE_REQUIRED');

    const inscribed = await updateAsset(authAdmin, asset, {
      unescoStatus: 'inscribed',
      changeReason: 'Declara UNESCO con la fuente existente verificada.',
    });
    assert.equal(inscribed.status, 200, JSON.stringify(inscribed.body));
    assert.equal(inscribed.body.data.unescoStatus, 'inscribed');

    const removeSources = await updateAsset(
      authAdmin,
      asset,
      {
        sourceRefs: [],
        changeReason: 'Intenta retirar la fuente de un activo UNESCO.',
      },
      1,
    );
    assert.equal(removeSources.status, 422);
    assert.equal(removeSources.body.error.code, 'UNESCO_SOURCE_REQUIRED');
  });

  it('no permite cambiar el código, el estado ni el vínculo desde la edición', async () => {
    const asset = await createAsset({ name: 'Activo estable' });
    const originalLocation = asset.locationId;

    const updated = await updateAsset(authAdmin, asset, {
      name: 'Activo renombrado',
      code: 'CODIGO-NUEVO',
      status: 'archived',
      locationId: new mongoose.Types.ObjectId().toString(),
      changeReason: 'Corrige el nombre sin alterar la identidad del activo.',
    });

    assert.equal(updated.status, 200, JSON.stringify(updated.body));
    assert.equal(updated.body.data.name, 'Activo renombrado');
    assert.equal(updated.body.data.code, asset.code);
    assert.equal(updated.body.data.status, 'active');
    assert.equal(
      updated.body.data.locationId,
      originalLocation ? String(originalLocation) : null,
    );
  });

  it('solo admin edita y consulta el historial de versiones', async () => {
    const asset = await createAsset();

    for (const auth of [authInspector, authHistorian]) {
      const update = await updateAsset(auth, asset, {
        name: 'Intento ajeno',
        changeReason: 'Intento de edición fuera del rol administrativo.',
      });
      assert.equal(update.status, 403);
    }

    const foreignVersions = await request(app)
      .get(`/api/heritage-assets/${asset._id}/versions`)
      .set('Authorization', authInspector);
    assert.equal(foreignVersions.status, 403);

    const adminVersions = await request(app)
      .get(`/api/heritage-assets/${asset._id}/versions`)
      .set('Authorization', authAdmin);
    assert.equal(adminVersions.status, 200);
  });

  it('actualiza geometrías Point y conserva Polygon al editar otros campos', async () => {
    const point = await createAsset();

    const moved = await updateAsset(authAdmin, point, {
      geometry: { type: 'Point', coordinates: [-69.67, 11.42] },
      changeReason: 'Corrige la coordenada según el levantamiento de campo.',
    });
    assert.equal(moved.status, 200, JSON.stringify(moved.body));
    assert.deepEqual(moved.body.data.geometry, {
      type: 'Point',
      coordinates: [-69.67, 11.42],
    });

    const polygon = await createAsset({
      code: `POLYGON-${Date.now()}`,
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-69.68, 11.41],
            [-69.67, 11.41],
            [-69.67, 11.42],
            [-69.68, 11.41],
          ],
        ],
      },
    });

    const unchangedGeometry = await updateAsset(authAdmin, polygon, {
      address: 'Dirección del polígono',
      changeReason: 'Corrige la dirección sin alterar el polígono.',
    });
    assert.equal(
      unchangedGeometry.status,
      200,
      JSON.stringify(unchangedGeometry.body),
    );
    assert.equal(unchangedGeometry.body.data.geometry.type, 'Polygon');

    const openPolygon = await updateAsset(
      authAdmin,
      polygon,
      {
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [-69.68, 11.41],
              [-69.67, 11.41],
              [-69.67, 11.42],
            ],
          ],
        },
        changeReason: 'Intenta guardar un polígono sin cerrar el anillo.',
      },
      1,
    );
    assert.equal(openPolygon.status, 422);
  });
});
