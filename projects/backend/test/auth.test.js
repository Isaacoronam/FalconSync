import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.MONGODB_URI_TEST ?? 'mongodb://127.0.0.1:27018/falconsync_auth_test?replicaSet=falconsyncTest';
process.env.JWT_ACCESS_SECRET =
  'test-access-secret-with-more-than-32-characters';
process.env.JWT_REFRESH_SECRET =
  'test-refresh-secret-with-more-than-32-characters';
process.env.BCRYPT_COST = '10';

const { default: app } = await import('../index.js');
const { connectDB, disconnectDB } = await import('../databases/db.js');
const { default: User } = await import('../databases/models/User.js');
const { default: RefreshSession } = await import(
  '../databases/models/RefreshSession.js'
);
const { default: LoginAttempt } = await import(
  '../databases/models/LoginAttempt.js'
);
const { default: Location } = await import('../databases/models/Location.js');
const { default: ConsentRecord } = await import(
  '../databases/models/ConsentRecord.js'
);
const { default: ConsentChallenge } = await import(
  '../databases/models/ConsentChallenge.js'
);
const { default: ConsentEvidence } = await import(
  '../databases/models/ConsentEvidence.js'
);
const { default: ConsentAnchor } = await import(
  '../databases/models/ConsentAnchor.js'
);
const { ensureAdmin } = await import('../microservices/adminBootstrap.js');
const { registerVerifiedUser } = await import('./helpers/registerUser.js');
const { ensureLegalTestDocuments } = await import('./helpers/registerUser.js');
const { findLastOutboxMessageFor } = await import(
  '../microservices/mailService.js'
);

const USER_PASSWORD = 'UsuarioSegura123';
const COOKIE_NAME = 'falconsync_refresh';

function cookiesFrom(response) {
  const header = response.headers['set-cookie'];
  return Array.isArray(header) ? header : header ? [header] : [];
}

function refreshCookie(response) {
  const cookie = cookiesFrom(response).find((item) =>
    item.startsWith(`${COOKIE_NAME}=`),
  );

  assert.ok(cookie, 'La respuesta debe incluir la cookie de renovación');
  return cookie;
}

function cookiePair(response) {
  return refreshCookie(response).split(';')[0];
}

async function registerRequest(overrides = {}) {
  return request(app)
    .post('/api/auth/register')
    .send({
      name: 'Ana',
      surname: 'Pérez',
      email: 'ana@example.com',
      password: USER_PASSWORD,
      ...overrides,
    });
}

async function register(overrides = {}) {
  const result = await registerVerifiedUser(app, {
    password: USER_PASSWORD,
    ...overrides,
  });

  return result.consented;
}

function tokenFromEmail(email) {
  const message = findLastOutboxMessageFor(email);
  const match = message?.text.match(/\/verificar-correo\?token=([A-Za-z0-9_-]+)/);

  assert.ok(match, 'El correo de verificación debe incluir un token');
  return match[1];
}

async function login(email = 'ana@example.com', password = USER_PASSWORD) {
  return request(app).post('/api/auth/login').send({ email, password });
}

describe('Autenticación FalconSync', () => {
  before(async () => {
    await connectDB();
    await ensureLegalTestDocuments();
    await Promise.all([
      User.init(),
      RefreshSession.init(),
      LoginAttempt.init(),
      Location.init(),
      ConsentRecord.init(),
      ConsentChallenge.init(),
      ConsentEvidence.init(),
      ConsentAnchor.init(),
    ]);
  });

  beforeEach(async () => {
    await Promise.all([
      RefreshSession.deleteMany({}),
      LoginAttempt.deleteMany({}),
      User.deleteMany({}),
      Location.deleteMany({}),
      ConsentRecord.deleteMany({}),
      ConsentChallenge.deleteMany({}),
      ConsentEvidence.deleteMany({}),
      ConsentAnchor.deleteMany({}),
    ]);
  });

  after(async () => {
    await Promise.all([
      RefreshSession.deleteMany({}),
      LoginAttempt.deleteMany({}),
      User.deleteMany({}),
      Location.deleteMany({}),
      ConsentRecord.deleteMany({}),
      ConsentChallenge.deleteMany({}),
      ConsentEvidence.deleteMany({}),
      ConsentAnchor.deleteMany({}),
    ]);
    await disconnectDB();
  });

  it('registra, verifica el correo y exige consentimiento antes de crear la sesión', async () => {
    const registered = await registerRequest({ email: 'Ana@Example.com' });

    assert.equal(registered.status, 201);
    assert.equal(registered.body.data.requiresEmailVerification, true);
    assert.equal(registered.body.data.emailSent, true);
    assert.equal(registered.body.data.accessToken, undefined);
    assert.equal(registered.headers['set-cookie'], undefined);
    assert.equal(registered.body.data.user.email, 'ana@example.com');
    assert.equal(registered.body.data.user.name, 'Ana');
    assert.equal(registered.body.data.user.surname, 'Pérez');
    assert.equal(registered.body.data.user.accountStatus, 'pending_email');
    assert.equal(registered.body.data.user.passwordHash, undefined);

    const verificationMessage = findLastOutboxMessageFor('ana@example.com');
    assert.ok(verificationMessage);
    assert.match(verificationMessage.html, /cid:falconsync-logo/);
    assert.equal(verificationMessage.attachments?.[0]?.cid, 'falconsync-logo');
    assert.equal(
      verificationMessage.attachments?.[0]?.contentType,
      'image/png',
    );

    const pendingLogin = await login();
    assert.equal(pendingLogin.status, 403);
    assert.equal(pendingLogin.body.error.code, 'EMAIL_NOT_VERIFIED');

    const verified = await request(app)
      .post('/api/auth/verify-email')
      .send({ token: tokenFromEmail('ana@example.com') });

    assert.equal(verified.status, 200, JSON.stringify(verified.body));
    assert.equal(verified.body.data.status, 'pending_consent');
    assert.ok(verified.body.data.consentTicket);
    assert.deepEqual(
      verified.body.data.documents.map((document) => document.slug).sort(),
      ['privacidad', 'terminos'],
    );

    const versions = Object.fromEntries(
      verified.body.data.documents.map((document) => [
        document.slug,
        document.version,
      ]),
    );

    const incomplete = await request(app)
      .post('/api/auth/consent')
      .send({
        ticket: verified.body.data.consentTicket,
        acceptedTerms: true,
        acceptedPrivacy: false,
        termsVersion: versions.terminos,
        privacyVersion: versions.privacidad,
      });

    assert.equal(incomplete.status, 400);
    assert.equal(incomplete.body.error.code, 'CONSENT_REQUIRED');
    assert.equal(
      await ConsentRecord.countDocuments({ subjectEmail: 'ana@example.com' }),
      0,
    );

    const consentRequired = await login();
    assert.equal(consentRequired.status, 403);
    assert.equal(consentRequired.body.error.code, 'CONSENT_REQUIRED');
    assert.ok(consentRequired.body.error.meta.consentTicket);

    const consented = await request(app)
      .post('/api/auth/consent')
      .send({
        ticket: consentRequired.body.error.meta.consentTicket,
        acceptedTerms: true,
        acceptedPrivacy: true,
        termsVersion: versions.terminos,
        privacyVersion: versions.privacidad,
      });

    assert.equal(consented.status, 200, JSON.stringify(consented.body));
    assert.ok(consented.body.data.accessToken);
    assert.equal(consented.body.data.user.accountStatus, 'active');
    assert.equal(consented.body.data.user.emailVerified, true);

    const cookie = refreshCookie(consented);
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Strict/i);
    assert.match(cookie, /Path=\/api\/auth/i);

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${consented.body.data.accessToken}`);

    assert.equal(me.status, 200);
    assert.equal(me.body.data.user.email, 'ana@example.com');

    const records = await ConsentRecord.find({
      subjectEmail: 'ana@example.com',
    }).lean();
    assert.equal(records.length, 2);
    assert.ok(records.every((record) => record.subjectEmailVerified === true));
    assert.ok(records.every((record) => record.accepted === true));
    assert.ok(records.every((record) => record.contentHash.length === 64));
  });

  it('rechaza correos duplicados sin distinguir mayúsculas', async () => {
    await register();
    const duplicate = await registerRequest({ email: 'ANA@example.com' });

    assert.equal(duplicate.status, 409);
    assert.equal(duplicate.body.error.code, 'EMAIL_IN_USE');
  });

  it('valida nombre, correo y fortaleza de la contraseña', async () => {
    const response = await registerRequest({
      name: 'A',
      email: 'correo-invalido',
      password: 'corta',
    });

    assert.equal(response.status, 400);
    assert.equal(response.body.error.code, 'VALIDATION_ERROR');
    assert.ok(response.body.error.details.length >= 3);
  });

  it('rechaza números y símbolos en nombre o apellido', async () => {
    const response = await registerRequest({
      name: 'Ana2',
      surname: 'Pérez!',
      email: 'ana-numeros@example.com',
    });

    assert.equal(response.status, 400);
    const details = response.body.error.details.join(' ');
    assert.match(details, /nombre solo puede contener letras/);
    assert.match(details, /apellido solo puede contener letras/);
  });

  it('exige apellido y limita nombre y apellido a 16 caracteres', async () => {
    const missing = await registerRequest({
      surname: '',
      email: 'sin-apellido@example.com',
    });
    assert.equal(missing.status, 400);
    assert.ok(
      missing.body.error.details.some((detail) =>
        detail.includes('apellido es obligatorio'),
      ),
    );

    const tooLong = await registerRequest({
      name: 'Alejandra',
      surname: 'Fernández de la Cruz',
      email: 'apellido-largo@example.com',
    });
    assert.equal(tooLong.status, 400);
    assert.ok(
      tooLong.body.error.details.some((detail) =>
        detail.includes('apellido no puede superar 16 caracteres'),
      ),
    );
  });

  it('acepta acentos, espacios internos, guiones y apóstrofes', async () => {
    const response = await registerRequest({
      name: 'María José',
      surname: "O'Brien-Pérez",
      email: 'maria@example.com',
    });

    assert.equal(response.status, 201, JSON.stringify(response.body));
    assert.equal(response.body.data.user.name, 'María José');
    assert.equal(response.body.data.user.surname, "O'Brien-Pérez");
  });

  it('inicia sesión con credenciales válidas y rechaza las inválidas', async () => {
    await register();

    const valid = await login();
    assert.equal(valid.status, 200);
    assert.ok(valid.body.data.accessToken);

    const wrongPassword = await login('ana@example.com', 'Incorrecta123');
    assert.equal(wrongPassword.status, 401);
    assert.equal(wrongPassword.body.error.code, 'INVALID_CREDENTIALS');

    const unknownUser = await login('nadie@example.com', 'Incorrecta123');
    assert.equal(unknownUser.status, 401);
    assert.equal(unknownUser.body.error.code, 'INVALID_CREDENTIALS');
  });

  it('rechaza registro y login desde un origen no confiable', async () => {
    const loginBlocked = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'https://evil.example')
      .send({ email: 'ana@example.com', password: USER_PASSWORD });

    assert.equal(loginBlocked.status, 403);
    assert.equal(loginBlocked.body.error.code, 'UNTRUSTED_ORIGIN');

    const registerBlocked = await request(app)
      .post('/api/auth/register')
      .set('Origin', 'https://evil.example')
      .send({
        name: 'Ana',
        surname: 'Pérez',
        email: 'ana@example.com',
        password: USER_PASSWORD,
      });

    assert.equal(registerBlocked.status, 403);
    assert.equal(registerBlocked.body.error.code, 'UNTRUSTED_ORIGIN');
  });

  it('bloquea progresivamente una cuenta tras varios fallos de contraseña', async () => {
    await register();

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const failed = await login('ana@example.com', 'Incorrecta123');
      assert.equal(failed.status, 401);
      assert.equal(failed.body.error.code, 'INVALID_CREDENTIALS');
    }

    const locked = await login();
    assert.equal(locked.status, 429);
    assert.equal(locked.body.error.code, 'LOGIN_THROTTLED');
    assert.ok(Number(locked.headers['retry-after']) >= 1);

    await LoginAttempt.deleteMany({});
    const unlocked = await login();
    assert.equal(unlocked.status, 200);
  });

  it('impide el acceso de cuentas desactivadas', async () => {
    await register();
    await User.updateOne({ email: 'ana@example.com' }, { isActive: false });

    const response = await login();

    assert.equal(response.status, 403);
    assert.equal(response.body.error.code, 'ACCOUNT_DISABLED');
  });

  it('protege /me sin token y con token inválido', async () => {
    const missing = await request(app).get('/api/auth/me');
    const invalid = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer token-invalido');

    assert.equal(missing.status, 401);
    assert.equal(missing.body.error.code, 'AUTHENTICATION_REQUIRED');
    assert.equal(invalid.status, 401);
    assert.equal(invalid.body.error.code, 'INVALID_ACCESS_TOKEN');
  });

  it('rota la cookie de renovación e invalida el token anterior', async () => {
    const registered = await register();
    const firstCookie = cookiePair(registered);

    const firstRefresh = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', firstCookie);

    assert.equal(firstRefresh.status, 200);
    assert.ok(firstRefresh.body.data.accessToken);

    const secondCookie = cookiePair(firstRefresh);
    assert.notEqual(secondCookie, firstCookie);

    const replay = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', firstCookie);

    assert.equal(replay.status, 401);
    assert.equal(replay.body.error.code, 'INVALID_REFRESH_TOKEN');

    const validRefresh = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', secondCookie);

    assert.equal(validRefresh.status, 200);
  });

  it('devuelve 401 si la cookie de renovación no existe o es inválida', async () => {
    const missing = await request(app).post('/api/auth/refresh');
    const invalid = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `${COOKIE_NAME}=no-es-un-jwt`);

    assert.equal(missing.status, 401);
    assert.equal(missing.body.error.code, 'SESSION_REQUIRED');
    assert.equal(invalid.status, 401);
    assert.equal(invalid.body.error.code, 'INVALID_REFRESH_TOKEN');
  });

  it('cierra la sesión y revoca la cookie de renovación', async () => {
    const registered = await register();
    const cookie = cookiePair(registered);

    const logout = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', cookie);

    assert.equal(logout.status, 204);
    assert.match(refreshCookie(logout), /Expires=Thu, 01 Jan 1970/i);

    const refresh = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', cookie);

    assert.equal(refresh.status, 401);
  });

  it('cambia la contraseña y revoca los tokens anteriores', async () => {
    const registered = await register();
    const oldAccessToken = registered.body.data.accessToken;
    const oldCookie = cookiePair(registered);

    const changed = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${oldAccessToken}`)
      .send({
        currentPassword: USER_PASSWORD,
        newPassword: 'NuevaSegura456',
      });

    assert.equal(changed.status, 200);
    assert.notEqual(changed.body.data.accessToken, oldAccessToken);

    const oldAccess = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${oldAccessToken}`);
    assert.equal(oldAccess.status, 401);
    assert.equal(oldAccess.body.error.code, 'SESSION_REVOKED');

    const oldRefresh = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', oldCookie);
    assert.equal(oldRefresh.status, 401);

    const oldPasswordLogin = await login('ana@example.com', USER_PASSWORD);
    assert.equal(oldPasswordLogin.status, 401);

    const newPasswordLogin = await login(
      'ana@example.com',
      'NuevaSegura456',
    );
    assert.equal(newPasswordLogin.status, 200);
  });

  it('bloquea el panel admin a usuarios normales y exige cambio de clave al admin inicial', async () => {
    await register();
    const userLogin = await login();

    const forbidden = await request(app)
      .get('/api/admin/summary')
      .set('Authorization', `Bearer ${userLogin.body.data.accessToken}`);

    assert.equal(forbidden.status, 403);
    assert.equal(forbidden.body.error.code, 'FORBIDDEN');

    const bootstrap = await ensureAdmin({
      email: 'admin@example.com',
      password: 'AdminInicial123',
      name: 'Administrador',
    });
    assert.equal(bootstrap.created, true);
    assert.equal(bootstrap.user.mustChangePassword, true);

    const adminLogin = await login('admin@example.com', 'AdminInicial123');
    assert.equal(adminLogin.status, 200);

    const blocked = await request(app)
      .get('/api/admin/summary')
      .set('Authorization', `Bearer ${adminLogin.body.data.accessToken}`);

    assert.equal(blocked.status, 403);
    assert.equal(blocked.body.error.code, 'PASSWORD_CHANGE_REQUIRED');

    const passwordChange = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${adminLogin.body.data.accessToken}`)
      .send({
        currentPassword: 'AdminInicial123',
        newPassword: 'AdminNueva456',
      });

    assert.equal(passwordChange.status, 200);

    const summary = await request(app)
      .get('/api/admin/summary')
      .set('Authorization', `Bearer ${passwordChange.body.data.accessToken}`);

    assert.equal(summary.status, 200);
    assert.equal(summary.body.data.users, 2);
    assert.equal(summary.body.data.byRole.admin, 1);
  });

  it('es idempotente al crear el administrador y no restablece su contraseña', async () => {
    const first = await ensureAdmin({
      email: 'admin@example.com',
      password: 'AdminInicial123',
      name: 'Administrador',
    });
    const second = await ensureAdmin({
      email: 'admin@example.com',
      password: 'OtraClaveDistinta456',
      name: 'Otro Nombre',
    });

    assert.equal(first.created, true);
    assert.equal(second.created, false);
    assert.equal(second.updated, false);
    assert.equal(second.user.name, 'Administrador');

    const loginWithOriginalPassword = await login(
      'admin@example.com',
      'AdminInicial123',
    );
    assert.equal(loginWithOriginalPassword.status, 200);
  });
});
