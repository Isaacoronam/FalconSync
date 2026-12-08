import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.MONGODB_URI_TEST ?? 'mongodb://127.0.0.1:27018/falconsync_legal_test?replicaSet=falconsyncTest';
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
const { default: ConsentRecord } = await import(
  '../databases/models/ConsentRecord.js'
);
const { default: ConsentEvidence } = await import(
  '../databases/models/ConsentEvidence.js'
);
const { default: ConsentChallenge } = await import(
  '../databases/models/ConsentChallenge.js'
);
const { default: ConsentAnchor } = await import(
  '../databases/models/ConsentAnchor.js'
);
const { ensureAdmin } = await import('../microservices/adminBootstrap.js');
const {
  ensureLegalTestDocuments,
  registerVerifiedUser,
} = await import('./helpers/registerUser.js');

const PASSWORD = 'LegalSegura123';
const ADMIN_PASSWORD = 'AdminLegal123';

let documents;

async function adminToken() {
  const admin = await ensureAdmin({
    email: 'admin@legal-test.local',
    password: ADMIN_PASSWORD,
    name: 'Admin Legal',
  });

  await User.updateOne(
    { _id: admin.user._id },
    { $set: { mustChangePassword: false } },
  );

  const login = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@legal-test.local', password: ADMIN_PASSWORD });

  assert.equal(login.status, 200, JSON.stringify(login.body));
  return login.body.data.accessToken;
}

function versions() {
  return Object.fromEntries(
    documents.map((document) => [document.slug, document.version]),
  );
}

describe('Documentos legales y consentimiento demostrable', () => {
  before(async () => {
    await connectDB();
    documents = await ensureLegalTestDocuments();
    await Promise.all([
      User.init(),
      RefreshSession.init(),
      ConsentRecord.init(),
      ConsentEvidence.init(),
      ConsentChallenge.init(),
      ConsentAnchor.init(),
    ]);
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      RefreshSession.deleteMany({}),
      ConsentRecord.deleteMany({}),
      ConsentEvidence.deleteMany({}),
      ConsentChallenge.deleteMany({}),
      ConsentAnchor.deleteMany({}),
    ]);
  });

  after(async () => {
    await Promise.all([
      User.deleteMany({}),
      RefreshSession.deleteMany({}),
      ConsentRecord.deleteMany({}),
      ConsentEvidence.deleteMany({}),
      ConsentChallenge.deleteMany({}),
      ConsentAnchor.deleteMany({}),
    ]);
    await disconnectDB();
  });

  it('publica documentos versionados e inmutables con hash de contenido', async () => {
    const response = await request(app).get('/api/legal/documents');

    assert.equal(response.status, 200);
    assert.equal(response.body.data.documents.length, 5);
    assert.deepEqual(
      response.body.data.documents.map((document) => document.slug),
      ['aviso-legal', 'terminos', 'privacidad', 'cookies', 'reembolsos'],
    );

    for (const document of response.body.data.documents) {
      assert.equal(document.version, '1.0.0');
      assert.match(document.contentHash, /^[a-f0-9]{64}$/);
      assert.ok(document.sections.length > 0);
    }

    const terms = await request(app).get('/api/legal/documents/terminos');
    assert.equal(terms.status, 200);
    assert.ok(
      terms.body.data.document.sections.some((section) =>
        section.heading.includes('Uso aceptable'),
      ),
    );

    const missing = await request(app).get('/api/legal/documents/no-existe');
    assert.equal(missing.status, 404);
  });

  it('registra dos consentimientos separados con evidencia y correo verificado', async () => {
    const result = await registerVerifiedUser(app, {
      email: 'consentimiento@example.com',
      password: PASSWORD,
    });

    assert.equal(result.user.accountStatus, 'active');
    assert.equal(result.user.emailVerified, true);

    const records = await ConsentRecord.find({
      subjectEmail: 'consentimiento@example.com',
    })
      .sort({ documentSlug: 1 })
      .lean();

    assert.equal(records.length, 2);
    assert.deepEqual(
      records.map((record) => record.documentSlug),
      ['privacidad', 'terminos'],
    );

    for (const record of records) {
      assert.equal(record.accepted, true);
      assert.equal(record.subjectEmailVerified, true);
      assert.ok(record.emailVerifiedAt instanceof Date);
      assert.ok(record.acceptedAt instanceof Date);
      assert.equal(record.documentVersion, '1.0.0');
      assert.match(record.contentHash, /^[a-f0-9]{64}$/);
      assert.match(record.ipHash, /^[a-f0-9]{64}$/);
      assert.equal(record.method, 'registration');
    }

    const evidence = await ConsentEvidence.find({
      user: records[0].user,
    }).lean();
    assert.equal(evidence.length, 1);
    assert.match(evidence[0].ipHash, /^[a-f0-9]{64}$/);
    assert.equal(typeof evidence[0].userAgent, 'string');

    const status = await request(app)
      .get('/api/legal/status')
      .set('Authorization', `Bearer ${result.accessToken}`);

    assert.equal(status.status, 200);
    assert.equal(status.body.data.legal.reconsentRequired, false);
    assert.equal(status.body.data.legal.accepted.length, 2);
  });

  it('rechaza reutilizar el enlace de verificación y el ticket de consentimiento', async () => {
    const registered = await request(app).post('/api/auth/register').send({
      name: 'Replay',
      surname: 'Prueba',
      email: 'replay@example.com',
      password: PASSWORD,
    });

    assert.equal(registered.status, 201);

    const { findLastOutboxMessageFor } = await import(
      '../microservices/mailService.js'
    );
    const message = findLastOutboxMessageFor('replay@example.com');
    const token = message.text.match(
      /\/verificar-correo\?token=([A-Za-z0-9_-]+)/,
    )[1];

    const verified = await request(app)
      .post('/api/auth/verify-email')
      .send({ token });
    assert.equal(verified.status, 200);

    const replay = await request(app)
      .post('/api/auth/verify-email')
      .send({ token });
    assert.equal(replay.status, 400);
    assert.equal(replay.body.error.code, 'INVALID_OR_EXPIRED_TOKEN');

    const consented = await request(app)
      .post('/api/auth/consent')
      .send({
        ticket: verified.body.data.consentTicket,
        acceptedTerms: true,
        acceptedPrivacy: true,
        termsVersion: versions().terminos,
        privacyVersion: versions().privacidad,
      });
    assert.equal(consented.status, 200);

    const replayConsent = await request(app)
      .post('/api/auth/consent')
      .send({
        ticket: verified.body.data.consentTicket,
        acceptedTerms: true,
        acceptedPrivacy: true,
        termsVersion: versions().terminos,
        privacyVersion: versions().privacidad,
      });
    assert.equal(replayConsent.status, 400);
    assert.equal(
      replayConsent.body.error.code,
      'INVALID_OR_EXPIRED_TOKEN',
    );
  });

  it('falla si el ticket no acepta ambos documentos o la versión cambió', async () => {
    const registered = await request(app).post('/api/auth/register').send({
      name: 'Version',
      surname: 'Prueba',
      email: 'version@example.com',
      password: PASSWORD,
    });
    assert.equal(registered.status, 201);

    const { findLastOutboxMessageFor } = await import(
      '../microservices/mailService.js'
    );
    const message = findLastOutboxMessageFor('version@example.com');
    const token = message.text.match(
      /\/verificar-correo\?token=([A-Za-z0-9_-]+)/,
    )[1];
    const verified = await request(app)
      .post('/api/auth/verify-email')
      .send({ token });
    assert.equal(verified.status, 200);

    const wrongVersion = await request(app)
      .post('/api/auth/consent')
      .send({
        ticket: verified.body.data.consentTicket,
        acceptedTerms: true,
        acceptedPrivacy: true,
        termsVersion: '0.0.1',
        privacyVersion: versions().privacidad,
      });

    assert.equal(wrongVersion.status, 409);
    assert.equal(wrongVersion.body.error.code, 'LEGAL_DOCUMENTS_CHANGED');
    assert.equal(
      await ConsentRecord.countDocuments({ subjectEmail: 'version@example.com' }),
      0,
    );
  });

  it('bloquea escrituras si cambia el perfil legal y permite re-consentir', async () => {
    const result = await registerVerifiedUser(app, {
      email: 'reconsent@example.com',
      password: PASSWORD,
    });

    await User.updateOne(
      { email: 'reconsent@example.com' },
      { $set: { legalConsentProfile: '0'.repeat(64) } },
    );

    const blocked = await request(app)
      .patch('/api/profile/me')
      .set('Authorization', `Bearer ${result.accessToken}`)
      .send({ name: 'Reconsent' });

    assert.equal(blocked.status, 403);
    assert.equal(blocked.body.error.code, 'LEGAL_RECONSENT_REQUIRED');

    const read = await request(app)
      .get('/api/profile/me')
      .set('Authorization', `Bearer ${result.accessToken}`);
    assert.equal(read.status, 200);

    const accepted = await request(app)
      .post('/api/legal/accept')
      .set('Authorization', `Bearer ${result.accessToken}`)
      .send({
        acceptedTerms: true,
        acceptedPrivacy: true,
        termsVersion: versions().terminos,
        privacyVersion: versions().privacidad,
      });

    assert.equal(accepted.status, 200, JSON.stringify(accepted.body));
    assert.equal(accepted.body.data.legal.reconsentRequired, false);

    const updated = await request(app)
      .patch('/api/profile/me')
      .set('Authorization', `Bearer ${result.accessToken}`)
      .send({ name: 'Reconsent' });

    assert.equal(updated.status, 200);
  });

  it('crea anclas diarias, las verifica y detecta alteraciones', async () => {
    const result = await registerVerifiedUser(app, {
      email: 'ancla@example.com',
      password: PASSWORD,
    });

    const earlier = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    await ConsentRecord.updateMany(
      { user: result.user.id },
      { $set: { acceptedAt: earlier } },
    );

    const token = await adminToken();
    const dayKey = earlier.toISOString().slice(0, 10);
    const created = await request(app)
      .post('/api/admin/legal/anchors')
      .set('Authorization', `Bearer ${token}`)
      .send({ dayKey });

    assert.equal(created.status, 201, JSON.stringify(created.body));
    assert.equal(created.body.data.anchor.recordCount, 2);

    const verification = await request(app)
      .get(`/api/admin/legal/anchors/${created.body.data.anchor.id}/verify`)
      .set('Authorization', `Bearer ${token}`);

    assert.equal(verification.status, 200);
    assert.equal(verification.body.data.verification.valid, true);

    const record = await ConsentRecord.findOne({
      subjectEmail: 'ancla@example.com',
    });
    const certificate = await request(app)
      .get(`/api/admin/legal/consent-records/${record._id}/certificate`)
      .set('Authorization', `Bearer ${token}`);

    assert.equal(certificate.status, 200);
    assert.equal(
      certificate.body.data.certificate.record.subjectEmailVerified,
      true,
    );
    assert.equal(
      certificate.body.data.certificate.anchorVerification.valid,
      true,
    );

    const exported = await request(app)
      .get('/api/admin/legal/consent-records/export')
      .set('Authorization', `Bearer ${token}`);

    assert.equal(exported.status, 200);
    assert.match(
      exported.headers['content-disposition'],
      /falconsync-consentimientos/,
    );

    const payload = JSON.parse(exported.text);
    assert.equal(payload.records.length, 2);
    assert.equal(payload.records[0].ip, undefined);

    await ConsentRecord.updateOne(
      { _id: record._id },
      { $set: { contentHash: 'f'.repeat(64) } },
    );

    const tampered = await request(app)
      .get(`/api/admin/legal/anchors/${created.body.data.anchor.id}/verify`)
      .set('Authorization', `Bearer ${token}`);

    assert.equal(tampered.status, 200);
    assert.equal(tampered.body.data.verification.valid, false);
    assert.equal(tampered.body.data.verification.rootMatch, false);
  });
});
