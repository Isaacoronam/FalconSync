import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { APIRequestContext, expect } from '@playwright/test';

export const BACKEND_URL = 'http://127.0.0.1:3101';
const OUTBOX_FILE = path.resolve('test-results/e2e-mail-outbox.jsonl');

interface RegistrationData {
  name: string;
  surname: string;
  email: string;
  password: string;
}

export async function readVerificationToken(email: string): Promise<string> {
  const normalized = email.trim().toLowerCase();

  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      const contents = await readFile(OUTBOX_FILE, 'utf8');
      const messages = contents
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line) as { to?: string; text?: string })
        .filter((message) => message.to?.toLowerCase() === normalized);

      const latest = messages.at(-1);
      const match = latest?.text?.match(/\/verificar-correo\?token=([A-Za-z0-9_-]+)/);

      if (match?.[1]) {
        return match[1];
      }
    } catch {
      // El archivo puede no existir todavía; se reintenta.
    }

    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  throw new Error(`No se encontró el correo de verificación para ${email}`);
}

/**
 * Completa verificación y consentimiento para una cuenta ya registrada.
 * Es el mismo flujo real; solo evita abrir el enlace desde el navegador
 * porque la suite no tiene un proveedor de correo.
 */
export async function completeRegistration(
  request: APIRequestContext,
  email: string,
): Promise<void> {
  const token = await readVerificationToken(email);
  const verified = await request.post(`${BACKEND_URL}/api/auth/verify-email`, {
    data: { token },
  });

  expect(verified.status(), 'verificar correo E2E').toBe(200);

  const body = (await verified.json()) as {
    data: {
      consentTicket: string;
      documents: Array<{ slug: string; version: string }>;
    };
  };
  const versions = Object.fromEntries(
    body.data.documents.map((document) => [document.slug, document.version]),
  );
  const consented = await request.post(`${BACKEND_URL}/api/auth/consent`, {
    data: {
      ticket: body.data.consentTicket,
      acceptedTerms: true,
      acceptedPrivacy: true,
      termsVersion: versions.terminos,
      privacyVersion: versions.privacidad,
    },
  });

  expect(consented.status(), 'consentimiento E2E').toBe(200);
}

export async function registerVerifiedUser(
  request: APIRequestContext,
  data: RegistrationData,
): Promise<void> {
  const registered = await request.post(`${BACKEND_URL}/api/auth/register`, {
    data,
  });

  expect(registered.status(), 'registro E2E').toBe(201);
  await completeRegistration(request, data.email);
}
