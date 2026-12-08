import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.MONGODB_URI_TEST ??
  'mongodb://127.0.0.1:27018/falconsync_realtime_test?replicaSet=falconsyncTest';
process.env.JWT_ACCESS_SECRET =
  'test-access-secret-with-more-than-32-characters';
process.env.JWT_REFRESH_SECRET =
  'test-refresh-secret-with-more-than-32-characters';
process.env.BCRYPT_COST = '10';

const { default: app } = await import('../index.js');
const { connectDB, disconnectDB } = await import('../databases/db.js');
const { default: DomainEvent } = await import(
  '../databases/models/DomainEvent.js'
);
const { default: HeritageAsset } = await import(
  '../databases/models/HeritageAsset.js'
);
const { default: Notification } = await import(
  '../databases/models/Notification.js'
);
const { default: RefreshSession } = await import(
  '../databases/models/RefreshSession.js'
);
const { default: Report } = await import('../databases/models/Report.js');
const { default: User } = await import('../databases/models/User.js');
const { hashPassword } = await import('../microservices/authService.js');
const { getOutboxMessages, clearOutbox } = await import(
  '../microservices/mailService.js'
);
const { verifyRealtimeTicket } = await import(
  '../microservices/realtime/ticketService.js'
);

const PASSWORD = 'UsuarioSegura123';

async function clearTestData() {
  await Promise.all([
    User.deleteMany({}),
    RefreshSession.deleteMany({}),
    HeritageAsset.deleteMany({}),
    Report.deleteMany({}),
    Notification.deleteMany({}),
    DomainEvent.collection.deleteMany({}),
  ]);
}

async function createUser(email, role = 'user') {
  return User.create({
    name: 'Usuario de prueba',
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

async function createAsset(_authorization) {
  return HeritageAsset.create({
    code: `ASSET-RT-${Date.now()}`,
    name: 'Activo de tiempo real',
    type: 'building',
    status: 'active',
    geometry: {
      type: 'Point',
      coordinates: [-69.6778, 11.4075],
    },
    createdBy: new mongoose.Types.ObjectId(),
  });
}

function ifMatch(version) {
  return `"${version}"`;
}

describe('Tiempo real y notificaciones', () => {
  before(async () => {
    await connectDB();
    await Promise.all([
      Notification.init(),
      HeritageAsset.init(),
      Report.init(),
    ]);
  });

  beforeEach(async () => {
    await clearTestData();
    clearOutbox();
  });

  after(async () => {
    await clearTestData();
    await disconnectDB();
  });

  it('emite un ticket de un solo uso y valida la sesión', async () => {
    const inspector = await createUser('rt-ticket@test.local', 'inspector');
    const authorization = await authorizationFor(inspector.email);

    const response = await request(app)
      .post('/api/realtime/ticket')
      .set('Authorization', authorization);

    assert.equal(response.status, 201, JSON.stringify(response.body));
    assert.equal(response.body.data.expiresIn, 60);
    assert.ok(response.body.data.ticket.length > 20);

    const identity = await verifyRealtimeTicket(response.body.data.ticket);
    assert.equal(identity.id, inspector.id);
    assert.equal(identity.role, 'inspector');

    await assert.rejects(
      () => verifyRealtimeTicket(response.body.data.ticket),
      /ya se usó/,
    );
  });

  it('persiste avisos y envía correo a inspectores y admins, no al turista', async () => {
    const historian = await createUser('rt-historian@test.local', 'historian');
    const inspector = await createUser('rt-inspector@test.local', 'inspector');
    const admin = await createUser('rt-admin@test.local', 'admin');
    const tourist = await createUser('rt-tourist@test.local');

    const historianAuth = await authorizationFor(historian.email);
    const inspectorAuth = await authorizationFor(inspector.email);
    const asset = await createAsset(inspectorAuth);

    const bothTargets = await request(app)
      .post('/api/reports')
      .set('Authorization', historianAuth)
      .send({
        heritageAssetId: asset.id,
        locationId: '0123456789abcdef01234567',
        category: 'cracks',
        description: 'Este reporte declara dos destinos y debe rechazarse.',
      });

    assert.equal(bothTargets.status, 400);
    assert.equal(bothTargets.body.error.code, 'VALIDATION_ERROR');

    const created = await request(app)
      .post('/api/reports')
      .set('Authorization', historianAuth)
      .send({
        heritageAssetId: asset.id,
        category: 'cracks',
        description: 'Fisuras visibles en el muro norte del activo.',
      });

    assert.equal(created.status, 201, JSON.stringify(created.body));

    const notifications = await Notification.find({
      type: 'report.created',
    }).sort({ createdAt: 1 });

    assert.equal(notifications.length, 2);
    const recipients = notifications.map((item) => String(item.userId)).sort();
    assert.deepEqual(
      recipients,
      [inspector.id, admin.id].sort(),
    );
    assert.ok(!recipients.includes(tourist.id));
    assert.ok(!recipients.includes(historian.id));

    const list = await request(app)
      .get('/api/realtime/notifications')
      .set('Authorization', inspectorAuth);

    assert.equal(list.status, 200);
    assert.equal(list.body.data.length, 1);
    assert.equal(list.body.meta.unreadCount, 1);
    assert.match(list.body.data[0].title, /Nuevo reporte/);

    const markRead = await request(app)
      .patch(`/api/realtime/notifications/${list.body.data[0].id}/read`)
      .set('Authorization', inspectorAuth);
    assert.equal(markRead.status, 200);
    assert.equal(markRead.body.data.updated, true);

    const afterRead = await request(app)
      .get('/api/realtime/notifications/unread-count')
      .set('Authorization', inspectorAuth);
    assert.equal(afterRead.body.data.unreadCount, 0);

    const outbox = getOutboxMessages();
    const reportEmails = outbox.filter((message) => message.type === 'report-notification');
    assert.equal(reportEmails.length, 2);
    assert.ok(reportEmails.some((message) => message.to === inspector.email));
    assert.ok(reportEmails.some((message) => message.to === admin.email));
  });

  it('permite al admin eliminar y restaurar un reporte con trazabilidad', async () => {
    const historian = await createUser('rt-delete-h@test.local', 'historian');
    const inspector = await createUser('rt-delete-i@test.local', 'inspector');
    const admin = await createUser('rt-delete-a@test.local', 'admin');

    const historianAuth = await authorizationFor(historian.email);
    const inspectorAuth = await authorizationFor(inspector.email);
    const adminAuth = await authorizationFor(admin.email);
    const asset = await createAsset(inspectorAuth);

    const created = await request(app)
      .post('/api/reports')
      .set('Authorization', historianAuth)
      .send({
        heritageAssetId: asset.id,
        category: 'moisture',
        description: 'Humedad ascendente en la base del muro.',
      });

    assert.equal(created.status, 201);
    const reportId = created.body.data.id;

    const forbidden = await request(app)
      .delete(`/api/reports/${reportId}`)
      .set('Authorization', inspectorAuth)
      .set('If-Match', ifMatch(0))
      .send({ reason: 'Intento sin permiso' });
    assert.equal(forbidden.status, 403);

    const deleted = await request(app)
      .delete(`/api/reports/${reportId}`)
      .set('Authorization', adminAuth)
      .set('If-Match', ifMatch(0))
      .send({ reason: 'Duplicado de otro reporte del mismo activo' });

    assert.equal(deleted.status, 200, JSON.stringify(deleted.body));
    assert.ok(deleted.body.data.deletedAt);

    const ownList = await request(app)
      .get('/api/reports/mine')
      .set('Authorization', historianAuth);
    assert.equal(ownList.body.data.length, 0);

    const hidden = await request(app)
      .get(`/api/reports/${reportId}`)
      .set('Authorization', historianAuth);
    assert.equal(hidden.status, 404);

    const trash = await request(app)
      .get('/api/reports/admin?deleted=true')
      .set('Authorization', adminAuth);
    assert.equal(trash.status, 200);
    assert.equal(trash.body.data.length, 1);

    const restored = await request(app)
      .post(`/api/reports/${reportId}/restore`)
      .set('Authorization', adminAuth)
      .set('If-Match', ifMatch(1));
    assert.equal(restored.status, 200, JSON.stringify(restored.body));
    assert.equal(restored.body.data.deletedAt, null);

    const visible = await request(app)
      .get(`/api/reports/${reportId}`)
      .set('Authorization', historianAuth);
    assert.equal(visible.status, 200);

    const events = await DomainEvent.find({
      aggregateType: 'Report',
      aggregateId: reportId,
      eventType: { $in: ['report.deleted', 'report.restored'] },
    }).sort({ occurredAt: 1 });
    assert.equal(events.length, 2);
  });
});
