import { randomUUID } from 'node:crypto';
import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { config } from '../helpers/env.js';
import { HttpError } from '../helpers/HttpError.js';

/**
 * Transporte de correo con dos modos:
 * - outbox (desarrollo/demo): guarda el mensaje en logs/mail-outbox.jsonl para
 *   poder abrir el enlace de verificación sin un proveedor externo.
 * - smtp (producción): envía con nodemailer usando las variables SMTP_*.
 *
 * En pruebas el mensaje solo vive en memoria. Ningún modo imprime el token en
 * la consola.
 */
const memoryOutbox = [];
let smtpTransporter = null;

function smtpTransporterInstance() {
  if (!smtpTransporter) {
    smtpTransporter = nodemailer.createTransport({
      host: config.mail.smtp.host,
      port: config.mail.smtp.port,
      secure: config.mail.smtp.secure,
      auth:
        config.mail.smtp.user && config.mail.smtp.pass
          ? {
              user: config.mail.smtp.user,
              pass: config.mail.smtp.pass,
            }
          : undefined,
    });
  }

  return smtpTransporter;
}

function validateMessage({ to, subject, text }) {
  if (typeof to !== 'string' || !to.includes('@') || to.length > 254) {
    throw new HttpError(
      500,
      'INVALID_MAIL_RECIPIENT',
      'El correo de destino no es válido',
    );
  }

  if (typeof subject !== 'string' || !subject.trim()) {
    throw new HttpError(
      500,
      'INVALID_MAIL_SUBJECT',
      'El correo no tiene asunto',
    );
  }

  if (typeof text !== 'string' || !text.trim()) {
    throw new HttpError(
      500,
      'INVALID_MAIL_BODY',
      'El correo no tiene contenido',
    );
  }
}

async function appendToOutboxFile(message) {
  await mkdir(path.dirname(config.mail.outboxFile), { recursive: true });
  await appendFile(
    config.mail.outboxFile,
    `${JSON.stringify(message)}\n`,
    { encoding: 'utf8', mode: 0o600 },
  );
}

export async function sendMail({
  to,
  subject,
  text,
  html,
  type = 'transactional',
  attachments = [],
}) {
  validateMessage({ to, subject, text });

  const attachmentMetadata = attachments.map((attachment) => ({
    filename: attachment.filename,
    cid: attachment.cid ?? null,
    contentType: attachment.contentType ?? null,
  }));

  const message = {
    id: randomUUID(),
    from: config.mail.from,
    replyTo: config.mail.replyTo,
    to,
    subject,
    text,
    html: html ?? null,
    type,
    createdAt: new Date().toISOString(),
    transport: config.mail.transport,
    ...(attachmentMetadata.length > 0
      ? { attachments: attachmentMetadata }
      : {}),
  };

  if (config.nodeEnv === 'test') {
    memoryOutbox.push(message);

    if (config.mail.outboxFileEnabled) {
      await appendToOutboxFile(message);
    }

    return message;
  }

  if (config.mail.transport === 'smtp') {
    try {
      const result = await smtpTransporterInstance().sendMail({
        from: message.from,
        replyTo: message.replyTo,
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html ?? undefined,
        attachments,
      });

      return { ...message, transport: 'smtp', messageId: result.messageId };
    } catch (error) {
      console.error('[FalconSync] No se pudo enviar el correo:', error.message);
      throw new HttpError(
        502,
        'EMAIL_DELIVERY_FAILED',
        'No se pudo enviar el correo de verificación. Inténtalo más tarde.',
      );
    }
  }

  memoryOutbox.push(message);

  if (config.mail.outboxFileEnabled) {
    await appendToOutboxFile(message);
  }

  console.log(
    `[FalconSync] Correo para ${to} guardado en el buzón de desarrollo (${config.mail.outboxFile}).`,
  );

  return message;
}

export function getOutboxMessages() {
  return memoryOutbox.map((message) => ({ ...message }));
}

export function findLastOutboxMessageFor(email) {
  const normalized = typeof email === 'string' ? email.trim().toLowerCase() : '';

  for (let index = memoryOutbox.length - 1; index >= 0; index -= 1) {
    if (memoryOutbox[index].to.toLowerCase() === normalized) {
      return { ...memoryOutbox[index] };
    }
  }

  return null;
}

export function clearOutbox() {
  memoryOutbox.length = 0;
}
