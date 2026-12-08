import assert from 'node:assert/strict';
import { access, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';
import request from 'supertest';

const temporaryRoot = await mkdtemp(
  path.join(os.tmpdir(), 'falconsync-account-deletion-'),
);

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.MONGODB_URI_TEST ??
  'mongodb://127.0.0.1:27018/falconsync_account_deletion_test?replicaSet=falconsyncTest';
process.env.JWT_ACCESS_SECRET =
  'test-access-secret-with-more-than-32-characters';
process.env.JWT_REFRESH_SECRET =
  'test-refresh-secret-with-more-than-32-characters';
process.env.BCRYPT_COST = '10';
process.env.UPLOAD_DIR = path.join(temporaryRoot, 'images');
process.env.UPLOAD_PRIVATE_DIR = path.join(temporaryRoot, 'documents');

const { default: app } = await import('../index.js');
const { connectDB, disconnectDB } = await import('../databases/db.js');
const { default: mongoose } = await import('mongoose');
const { default: User } = await import('../databases/models/User.js');
const { default: RefreshSession } = await import(
  '../databases/models/RefreshSession.js'
);
const { default: CheckIn } = await import('../databases/models/CheckIn.js');
const { default: UserAchievement } = await import(
  '../databases/models/UserAchievement.js'
);
const { default: Conversation } = await import(
  '../databases/models/Conversation.js'
);
const { default: Message } = await import('../databases/models/Message.js');
const { default: ChannelLink } = await import(
  '../databases/models/ChannelLink.js'
);
const { default: ChannelLinkCode } = await import(
  '../databases/models/ChannelLinkCode.js'
);
const { default: ConsentRecord } = await import(
  '../databases/models/ConsentRecord.js'
);
const { default: ConsentChallenge } = await import(
  '../databases/models/ConsentChallenge.js'
);
const { default: ConsentEvidence } = await import(
  '../databases/models/ConsentEvidence.js'
);
const { default: AuditLog } = await import(
  '../databases/models/AuditLog.js'
);
const { default: LoginAttempt } = await import(
  '../databases/models/LoginAttempt.js'
);
const { verifyPassword } = await import('../microservices/authService.js');
const { registerVerifiedUser } = await import('./helpers/registerUser.js');

const PASSWORD = 'EliminarCuenta123';
const USER_COLLECTIONS = [
  RefreshSession,
  CheckIn,
  UserAchievement,
  Conversation,
  Message,
  ChannelLink,
  ChannelLinkCode,
  ConsentRecord,
  ConsentChallenge,
  ConsentEvidence,
  AuditLog,
  LoginAttempt,
  User,
];

async function createAccount(email) {
  return registerVerifiedUser(app, {
    name: 'Eliminar',
    surname: 'Cuenta',
    email,
    password: PASSWORD,
  });
}

function deleteRequest(account, body) {
  return request(app)
    .post('/api/auth/delete-account')
    .set('Authorization', `Bearer ${account.accessToken}`)
    .send(body);
}

describe('Eliminación de cuenta', () => {
  before(async () => {
    await connectDB();
    await Promise.all(USER_COLLECTIONS.map((model) => model.init()));
  });

  beforeEach(async () => {
    await Promise.all(
      USER_COLLECTIONS.map((model) => model.deleteMany({})),
    );
    await rm(path.join(temporaryRoot, 'documents'), {
      recursive: true,
      force: true,
    });
    await rm(path.join(temporaryRoot, 'images'), {
      recursive: true,
      force: true,
    });
  });

  after(async () => {
    await Promise.all(
      USER_COLLECTIONS.map((model) => model.deleteMany({})),
    );
    await disconnectDB();
    await rm(temporaryRoot, { recursive: true, force: true });
  });

  it('exige autenticación y no revela datos sin sesión', async () => {
    const response = await request(app)
      .post('/api/auth/delete-account')
      .send({ password: PASSWORD, confirmation: 'ELIMINAR' });

    assert.equal(response.status, 401);
    assert.equal(response.body.error.code, 'AUTHENTICATION_REQUIRED');
  });

  it('rechaza la contraseña incorrecta o una confirmación distinta', async () => {
    const account = await createAccount('delete-invalid@example.com');

    const wrongPassword = await deleteRequest(account, {
      password: 'Incorrecta123',
      confirmation: 'ELIMINAR',
    });

    assert.equal(wrongPassword.status, 400);
    assert.equal(wrongPassword.body.error.code, 'INVALID_CURRENT_PASSWORD');

    const wrongConfirmation = await deleteRequest(account, {
      password: PASSWORD,
      confirmation: 'BORRAR',
    });

    assert.equal(wrongConfirmation.status, 400);
    assert.equal(wrongConfirmation.body.error.code, 'VALIDATION_ERROR');

    const untouched = await User.findById(account.user.id);
    assert.equal(untouched.isActive, true);
    assert.equal(untouched.accountStatus, 'active');
    assert.equal(untouched.deletedAt, undefined);
  });

  it('borra el contenido personal, conserva la evidencia y libera el correo', async () => {
    const email = 'delete-full@example.com';
    const account = await createAccount(email);
    const userId = account.user.id;
    const avatarFilename = `${Date.now()}-avatar.png`;
    const checkInFilename = `${Date.now()}-checkin.jpg`;

    await mkdir(path.join(temporaryRoot, 'documents', 'avatars'), {
      recursive: true,
    });
    await mkdir(path.join(temporaryRoot, 'documents', 'check-ins'), {
      recursive: true,
    });
    await writeFile(
      path.join(temporaryRoot, 'documents', 'avatars', avatarFilename),
      'avatar',
    );
    await writeFile(
      path.join(temporaryRoot, 'documents', 'check-ins', checkInFilename),
      'checkin',
    );

    await User.updateOne(
      { _id: userId },
      {
        $set: {
          avatarFilename,
          avatarMimeType: 'image/png',
          avatarSize: 6,
          avatarUpdatedAt: new Date(),
        },
      },
    );

    await CheckIn.create({
      user: userId,
      location: new mongoose.Types.ObjectId(),
      coordinates: { type: 'Point', coordinates: [-69.68, 11.4] },
      distanceMeters: 12,
      geofenceRadiusMeters: 100,
      tokenVersion: 0,
      photo: {
        filename: checkInFilename,
        mimeType: 'image/jpeg',
        size: 7,
      },
    });

    await UserAchievement.create({
      user: userId,
      type: 'location',
      sourceId: new mongoose.Types.ObjectId(),
      sourceSlug: 'catedral-de-coro',
      name: 'Catedral de Coro',
    });

    const conversation = await Conversation.create({
      userId,
      assistant: 'inspection',
      startedAt: new Date(),
      lastMessageAt: new Date(),
      retentionUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      corpusVersion: 'test',
    });

    await Message.create({
      conversationId: conversation._id,
      role: 'user',
      content: 'Mensaje de prueba',
      abstained: false,
      retrieval: { corpusVersion: 'test' },
      retentionUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    });

    await ChannelLink.create({
      user: userId,
      channel: 'telegram',
      externalId: '123456',
      chatId: '123456',
    });

    await ChannelLinkCode.create({
      user: userId,
      codeHash: 'a'.repeat(64),
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });

    const deleted = await deleteRequest(account, {
      password: PASSWORD,
      confirmation: 'eliminar',
    });

    assert.equal(deleted.status, 200, JSON.stringify(deleted.body));
    assert.equal(deleted.body.data.deleted, true);

    const cookies = Array.isArray(deleted.headers['set-cookie'])
      ? deleted.headers['set-cookie']
      : deleted.headers['set-cookie']
        ? [deleted.headers['set-cookie']]
        : [];
    assert.ok(
      cookies.some((cookie) =>
        cookie.startsWith('falconsync_refresh=;'),
      ),
    );

    const anonymized = await User.findById(userId).select('+passwordHash');
    assert.equal(anonymized.isActive, false);
    assert.equal(anonymized.accountStatus, 'deleted');
    assert.equal(anonymized.name, 'Cuenta eliminada');
    assert.match(anonymized.email, /^deleted\+/);
    assert.match(anonymized.username, /^deleted-/);
    assert.ok(anonymized.deletedAt);
    assert.equal(anonymized.emailVerifiedAt, null);
    assert.equal(anonymized.legalConsentAt, null);
    assert.equal(await verifyPassword(PASSWORD, anonymized.passwordHash), false);

    assert.equal(await CheckIn.countDocuments({ user: userId }), 0);
    assert.equal(await UserAchievement.countDocuments({ user: userId }), 0);
    assert.equal(await Conversation.countDocuments({ userId }), 0);
    assert.equal(await Message.countDocuments({}), 0);
    assert.equal(await ChannelLink.countDocuments({ user: userId }), 0);
    assert.equal(await ChannelLinkCode.countDocuments({ user: userId }), 0);
    assert.equal(await RefreshSession.countDocuments({ user: userId }), 0);
    assert.equal(await ConsentChallenge.countDocuments({ user: userId }), 0);

    assert.ok(await ConsentRecord.countDocuments({ user: userId }) > 0);
    assert.ok(await ConsentEvidence.countDocuments({ user: userId }) > 0);

    await assert.rejects(
      access(path.join(temporaryRoot, 'documents', 'avatars', avatarFilename)),
      { code: 'ENOENT' },
    );
    await assert.rejects(
      access(
        path.join(temporaryRoot, 'documents', 'check-ins', checkInFilename),
      ),
      { code: 'ENOENT' },
    );

    const audit = await AuditLog.findOne({
      action: 'account.deleted',
      entityId: userId,
    });

    assert.ok(audit);
    assert.equal(audit.actorEmail, email);

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email, password: PASSWORD });

    assert.equal(login.status, 401);

    const reRegistered = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Nueva',
        surname: 'Cuenta',
        email,
        password: PASSWORD,
      });

    assert.equal(reRegistered.status, 201, JSON.stringify(reRegistered.body));
  });

  it('bloquea la eliminación autoservicio de una cuenta administrativa', async () => {
    const account = await createAccount('delete-admin@example.com');

    await User.updateOne(
      { _id: account.user.id },
      { $set: { role: 'admin' } },
    );

    const response = await deleteRequest(account, {
      password: PASSWORD,
      confirmation: 'ELIMINAR',
    });

    assert.equal(response.status, 403);
    assert.equal(response.body.error.code, 'ACCOUNT_DELETION_NOT_ALLOWED');

    const untouched = await User.findById(account.user.id);
    assert.equal(untouched.isActive, true);
    assert.equal(untouched.accountStatus, 'active');
  });
});
