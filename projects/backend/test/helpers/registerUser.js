import assert from 'node:assert/strict';
import request from 'supertest';
import {
  ensureLegalDocuments,
  getConsentDocuments,
} from '../../microservices/legal/legalService.js';
import { findLastOutboxMessageFor } from '../../microservices/mailService.js';

let documentsReady = false;

export async function ensureLegalTestDocuments() {
  if (!documentsReady) {
    await ensureLegalDocuments();
    documentsReady = true;
  }

  return getConsentDocuments();
}

function verificationTokenFromMessage(message) {
  assert.ok(message, 'El registro debe generar un correo de verificación');

  const match = message.text.match(
    /\/verificar-correo\?token=([A-Za-z0-9_-]+)/,
  );

  assert.ok(match, 'El correo debe incluir el enlace de verificación');
  return match[1];
}

function consentVersions(documents) {
  const terms = documents.find((document) => document.slug === 'terminos');
  const privacy = documents.find((document) => document.slug === 'privacidad');

  assert.ok(terms, 'Debe existir la versión vigente de Términos');
  assert.ok(privacy, 'Debe existir la versión vigente de Privacidad');

  return {
    termsVersion: terms.version,
    privacyVersion: privacy.version,
  };
}

export function cookiePair(response) {
  const header = response.headers['set-cookie'];
  const cookies = Array.isArray(header) ? header : header ? [header] : [];
  const cookie = cookies.find((item) =>
    item.startsWith('falconsync_refresh='),
  );

  assert.ok(cookie, 'La respuesta debe incluir la cookie de renovación');
  return cookie.split(';')[0];
}

/**
 * Completa el flujo real de alta: registro → verificación de correo →
 * consentimiento → sesión. Los tests que necesitan una cuenta operativa deben
 * usar este helper en lugar de saltarse la verificación.
 */
export async function registerVerifiedUser(app, overrides = {}) {
  const documents = await ensureLegalTestDocuments();
  const email = overrides.email ?? 'ana@example.com';
  const password = overrides.password ?? 'UsuarioSegura123';
  const registered = await request(app)
    .post('/api/auth/register')
    .send({
      name: 'Ana',
      surname: 'Pérez',
      email,
      password,
      ...overrides,
      email,
      password,
    });

  assert.equal(registered.status, 201, JSON.stringify(registered.body));
  assert.equal(registered.body.data.requiresEmailVerification, true);
  assert.equal(registered.body.data.accessToken, undefined);

  const message = findLastOutboxMessageFor(email);
  const token = verificationTokenFromMessage(message);
  const verified = await request(app)
    .post('/api/auth/verify-email')
    .send({ token });

  assert.equal(verified.status, 200, JSON.stringify(verified.body));
  assert.equal(verified.body.data.status, 'pending_consent');

  const consented = await request(app)
    .post('/api/auth/consent')
    .send({
      ticket: verified.body.data.consentTicket,
      acceptedTerms: true,
      acceptedPrivacy: true,
      ...consentVersions(documents),
    });

  assert.equal(consented.status, 200, JSON.stringify(consented.body));

  return {
    email,
    password,
    user: consented.body.data.user,
    accessToken: consented.body.data.accessToken,
    cookie: cookiePair(consented),
    registered,
    verified,
    consented,
    verificationToken: token,
    documents,
  };
}
