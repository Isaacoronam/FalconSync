import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import 'dotenv/config';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const nodeEnv = process.env.NODE_ENV ?? 'development';

function toNumber(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function toPositiveInteger(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function toBoolean(value, fallback) {
  if (value === undefined) {
    return fallback;
  }

  return value === 'true';
}

const PLACEHOLDER_SECRET_PATTERNS = [
  /genera[- ]un[- ]secreto/i,
  /cambia[- ](esta|esto)/i,
  /change[-_ ]?me/i,
  /your[-_ ]?(secret|key|password)/i,
  /example/i,
  /placeholder/i,
  /^falconsync-(test|dev|demo)/i,
  /^secreto/i,
  /^test[-_]/i,
];

export function isPlaceholderSecret(value) {
  if (typeof value !== 'string') {
    return false;
  }

  const normalized = value.trim().toLowerCase();

  if (!normalized) {
    return true;
  }

  return PLACEHOLDER_SECRET_PATTERNS.some((pattern) => pattern.test(normalized));
}

function requireSecret(name) {
  const value = process.env[name];

  if (value && value.length >= 32) {
    if (nodeEnv === 'production' && isPlaceholderSecret(value)) {
      throw new Error(
        `[FalconSync] ${name} conserva un valor de ejemplo. Genera un secreto aleatorio propio antes de desplegar en producción.`,
      );
    }

    if (nodeEnv === 'development' && isPlaceholderSecret(value)) {
      console.warn(
        `[FalconSync] ${name} usa un valor de ejemplo. No lo uses en producción.`,
      );
    }

    return value;
  }

  if (nodeEnv === 'test') {
    return `falconsync-test-${name.toLowerCase()}-000000000000`;
  }

  throw new Error(
    `[FalconSync] ${name} debe estar definido y tener al menos 32 caracteres. Copia .env.example a .env y genera secretos propios.`,
  );
}

export const config = {
  nodeEnv,
  port: toNumber(process.env.PORT, 3000),
  mongoUri:
    process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/falconsync',
  corsOrigins: (process.env.CORS_ORIGIN ?? 'http://localhost:4200')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  trustProxy: toBoolean(process.env.TRUST_PROXY, false),
  app: {
    // URL pública de la SPA. Se usa para construir el enlace de verificación
    // de correo; nunca se envía el token a un dominio distinto.
    publicWebUrl: (
      process.env.PUBLIC_WEB_URL?.trim() || 'http://localhost:4200'
    ).replace(/\/+$/, ''),
  },
  checkIn: {
    // Secreto dedicado al QR estable de check-in. Si falta, el servicio
    // deriva una clave del secreto de acceso y avisa en el arranque.
    qrSecret: process.env.CHECKIN_QR_SECRET?.trim() || '',
  },
  legal: {
    emailVerificationTtlMinutes: toPositiveInteger(
      process.env.EMAIL_VERIFICATION_TTL_MINUTES,
      24 * 60,
    ),
    consentTtlMinutes: toPositiveInteger(
      process.env.CONSENT_TICKET_TTL_MINUTES,
      30,
    ),
    resendLimit: toPositiveInteger(process.env.EMAIL_RESEND_LIMIT, 3),
    resendWindowMinutes: toPositiveInteger(
      process.env.EMAIL_RESEND_WINDOW_MINUTES,
      60,
    ),
    evidenceRetentionDays: toPositiveInteger(
      process.env.CONSENT_EVIDENCE_RETENTION_DAYS,
      5 * 365,
    ),
    pendingAccountTtlDays: toPositiveInteger(
      process.env.PENDING_ACCOUNT_TTL_DAYS,
      7,
    ),
    // Secreto dedicado para el HMAC de las anclas. Si falta, legalService
    // deriva uno del secreto de acceso y avisa en el arranque.
    anchorSecret: process.env.CONSENT_ANCHOR_SECRET?.trim() || '',
    // La IP completa solo se guarda si se habilita explícitamente. El hash
    // HMAC se guarda siempre para poder correlacionar sin conservar el dato
    // crudo.
    storeRawIp: toBoolean(process.env.CONSENT_STORE_RAW_IP, true),
  },
  mail: {
    transport: process.env.MAIL_TRANSPORT === 'smtp' ? 'smtp' : 'outbox',
    from:
      process.env.MAIL_FROM?.trim() ||
      'FalconSync <falconsyncgroup@gmail.com>',
    replyTo:
      process.env.MAIL_REPLY_TO?.trim() || 'falconsyncgroup@gmail.com',
    outboxFile: path.resolve(
      process.env.MAIL_OUTBOX_FILE?.trim() ||
        path.join(backendRoot, 'logs', 'mail-outbox.jsonl'),
    ),
    // En pruebas solo se escribe el buzón si el entorno lo pide de forma
    // explícita. La suite E2E lo hace para poder leer el enlace sin un
    // proveedor de correo real.
    outboxFileEnabled:
      nodeEnv !== 'test' || Boolean(process.env.MAIL_OUTBOX_FILE?.trim()),
    smtp: {
      host: process.env.SMTP_HOST?.trim() || '',
      port: toPositiveInteger(process.env.SMTP_PORT, 587),
      secure: toBoolean(process.env.SMTP_SECURE, false),
      user: process.env.SMTP_USER?.trim() || '',
      pass: process.env.SMTP_PASS || '',
    },
  },
  auth: {
    accessSecret: requireSecret('JWT_ACCESS_SECRET'),
    refreshSecret: requireSecret('JWT_REFRESH_SECRET'),
    accessTtlSeconds: toPositiveInteger(
      process.env.ACCESS_TOKEN_TTL_SECONDS,
      15 * 60,
    ),
    refreshTtlDays: toPositiveInteger(process.env.REFRESH_TOKEN_TTL_DAYS, 7),
    bcryptCost: toPositiveInteger(process.env.BCRYPT_COST, 12),
    cookieName: process.env.REFRESH_COOKIE_NAME ?? 'falconsync_refresh',
    cookieSecure: toBoolean(
      process.env.COOKIE_SECURE,
      nodeEnv === 'production',
    ),
  },
  uploads: {
    dir: path.resolve(
      process.env.UPLOAD_DIR ?? path.join(backendRoot, 'uploads', 'images'),
    ),
    privateDir: path.resolve(
      process.env.UPLOAD_PRIVATE_DIR ??
        path.join(backendRoot, 'uploads', 'documents'),
    ),
    publicPrefix: '/api/uploads',
    maxImageBytes: toPositiveInteger(
      process.env.UPLOAD_MAX_IMAGE_BYTES,
      5 * 1024 * 1024,
    ),
  },
  evidence: {
    maxBytes: toPositiveInteger(
      process.env.EVIDENCE_MAX_BYTES,
      10 * 1024 * 1024,
    ),
    retentionDays: toPositiveInteger(
      process.env.EVIDENCE_RETENTION_DAYS,
      365,
    ),
    // Sin un motor antimalware desplegado no se habilitan cargas en producción.
    // Los entornos de desarrollo y prueba permiten el flujo explícitamente no escaneado.
    scanRequired: nodeEnv === 'production',
    allowUnscanned: nodeEnv !== 'production',
  },
  telegram: {
    // El canal permanece apagado hasta que exista un token propio y una
    // decisión operativa explícita.
    enabled: toBoolean(process.env.TELEGRAM_ENABLED, false),
    botToken: process.env.TELEGRAM_BOT_TOKEN?.trim() || '',
    // URL pública de la SPA: los mensajes del bot la usan para enlazar al
    // perfil, a las fichas de POI y al detalle de una incidencia.
    webUrl: (
      process.env.TELEGRAM_WEB_URL?.trim() || 'http://localhost:4200'
    ).replace(/\/+$/, ''),
    mode: process.env.TELEGRAM_MODE === 'webhook' ? 'webhook' : 'polling',
    webhookUrl: process.env.TELEGRAM_WEBHOOK_URL?.trim() || '',
    webhookSecret: process.env.TELEGRAM_WEBHOOK_SECRET?.trim() || '',
    webhookPort: toPositiveInteger(process.env.TELEGRAM_WEBHOOK_PORT, 3201),
    webhookPath:
      process.env.TELEGRAM_WEBHOOK_PATH?.trim() || '/telegram/webhook',
    linkCodeTtlMinutes: toPositiveInteger(
      process.env.TELEGRAM_LINK_CODE_TTL_MINUTES,
      10,
    ),
    maxQueriesPerHour: toPositiveInteger(
      process.env.TELEGRAM_MAX_QUERIES_PER_HOUR,
      20,
    ),
    maxReportsPerDay: toPositiveInteger(
      process.env.TELEGRAM_MAX_REPORTS_PER_DAY,
      3,
    ),
  },
  assistant: {
    touristEnabled: toBoolean(process.env.RAG_TOURIST_ENABLED, false),
    technicalEnabled: toBoolean(process.env.RAG_TECHNICAL_ENABLED, false),
    corpusVersion: process.env.RAG_CORPUS_VERSION?.trim() || null,
    embeddingModel:
      process.env.RAG_EMBEDDING_MODEL?.trim() ||
      'Xenova/paraphrase-multilingual-MiniLM-L12-v2',
    embeddingDtype: process.env.RAG_EMBEDDING_DTYPE?.trim() || 'q8',
    embeddingCacheDir: path.resolve(
      process.env.RAG_EMBEDDING_CACHE_DIR?.trim() || path.join(backendRoot, 'models'),
    ),
    embeddingAllowRemote: toBoolean(process.env.RAG_EMBEDDING_ALLOW_REMOTE, true),
    minSimilarity: toNumber(process.env.RAG_MIN_SIMILARITY, 0.6),
  },
  panoramas: {
    // El original nunca se sirve: se guarda bajo UPLOAD_PRIVATE_DIR. El límite
    // protege la memoria del proceso antes de decodificar la imagen maestra.
    maxBytes: toPositiveInteger(
      process.env.PANORAMA_MAX_BYTES,
      40 * 1024 * 1024,
    ),
    maxPixels: toPositiveInteger(
      process.env.PANORAMA_MAX_PIXELS,
      120_000_000,
    ),
    derivativeWidth: toPositiveInteger(
      process.env.PANORAMA_DERIVATIVE_WIDTH,
      4096,
    ),
    thumbnailWidth: 640,
    minWidth: 1024,
  },
};

function isInsideDirectory(parent, child) {
  const normalize = (value) =>
    process.platform === 'win32' ? value.toLowerCase() : value;
  const relative = path.relative(normalize(parent), normalize(child));

  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

// El estático de /api/uploads sirve UPLOAD_DIR. Si la carpeta privada quedara
// dentro, la evidencia y los datos personales serían accesibles sin autorización.
if (isInsideDirectory(config.uploads.dir, config.uploads.privateDir)) {
  throw new Error(
    `[FalconSync] UPLOAD_PRIVATE_DIR (${config.uploads.privateDir}) no puede estar dentro de UPLOAD_DIR (${config.uploads.dir}). Usa carpetas separadas, por ejemplo uploads/images y uploads/documents.`,
  );
}

// Configuraciones heredadas apuntaban UPLOAD_DIR a la raíz uploads/ y dejaban
// documents/ dentro del estático público.
if (fs.existsSync(path.join(config.uploads.dir, 'documents'))) {
  throw new Error(
    `[FalconSync] UPLOAD_DIR (${config.uploads.dir}) contiene una carpeta documents/. El estático público expondría evidencia y datos privados. Cambia UPLOAD_DIR a uploads/images.`,
  );
}

if (config.telegram.enabled && !config.telegram.botToken) {
  throw new Error(
    '[FalconSync] TELEGRAM_ENABLED=true exige TELEGRAM_BOT_TOKEN. Configúralo en .env o en el gestor de secretos.',
  );
}

if (config.telegram.enabled && config.telegram.mode === 'webhook') {
  if (!/^https:\/\/[^\s]+$/i.test(config.telegram.webhookUrl)) {
    throw new Error(
      '[FalconSync] TELEGRAM_WEBHOOK_URL debe ser una URL HTTPS pública cuando TELEGRAM_MODE=webhook.',
    );
  }
  if (config.telegram.webhookPort > 65535) {
    throw new Error(
      '[FalconSync] TELEGRAM_WEBHOOK_PORT debe ser un puerto válido entre 1 y 65535.',
    );
  }
  if (
    config.telegram.webhookSecret.length < 16 ||
    config.telegram.webhookSecret.length > 256 ||
    !/^[A-Za-z0-9_-]+$/.test(config.telegram.webhookSecret)
  ) {
    throw new Error(
      '[FalconSync] TELEGRAM_WEBHOOK_SECRET debe tener entre 16 y 256 caracteres y solo usar A-Z, a-z, 0-9, _ y -.',
    );
  }
}

if (config.telegram.linkCodeTtlMinutes > 60) {
  throw new Error(
    '[FalconSync] TELEGRAM_LINK_CODE_TTL_MINUTES no puede superar 60 minutos.',
  );
}

if (!/^https?:\/\/[^\s]+$/i.test(config.telegram.webUrl)) {
  throw new Error(
    '[FalconSync] TELEGRAM_WEB_URL debe ser una URL http(s) válida, por ejemplo https://falconsync.example.',
  );
}

if (
  nodeEnv === 'production' &&
  config.telegram.enabled &&
  !/^https:\/\//i.test(config.telegram.webUrl)
) {
  throw new Error(
    '[FalconSync] TELEGRAM_WEB_URL debe usar HTTPS cuando TELEGRAM_ENABLED=true en producción.',
  );
}

if (config.auth.bcryptCost < 10 || config.auth.bcryptCost > 15) {
  throw new Error(
    '[FalconSync] BCRYPT_COST debe estar entre 10 y 15 para equilibrar seguridad y rendimiento.',
  );
}

if (!/^https?:\/\/[^\s]+$/i.test(config.app.publicWebUrl)) {
  throw new Error(
    '[FalconSync] PUBLIC_WEB_URL debe ser una URL http(s) válida, por ejemplo https://falconsync.example.',
  );
}

let publicWebHostname = '';

try {
  publicWebHostname = new URL(config.app.publicWebUrl).hostname;
} catch {
  publicWebHostname = '';
}

if (
  nodeEnv === 'production' &&
  (!/^https:\/\//i.test(config.app.publicWebUrl) ||
    ['localhost', '127.0.0.1', '::1', '[::1]'].includes(publicWebHostname))
) {
  throw new Error(
    '[FalconSync] PUBLIC_WEB_URL debe usar HTTPS y un dominio público en producción.',
  );
}

if (
  config.legal.emailVerificationTtlMinutes < 5 ||
  config.legal.emailVerificationTtlMinutes > 7 * 24 * 60
) {
  throw new Error(
    '[FalconSync] EMAIL_VERIFICATION_TTL_MINUTES debe estar entre 5 y 10080 minutos.',
  );
}

if (config.legal.consentTtlMinutes < 5 || config.legal.consentTtlMinutes > 120) {
  throw new Error(
    '[FalconSync] CONSENT_TICKET_TTL_MINUTES debe estar entre 5 y 120 minutos.',
  );
}

if (
  config.legal.evidenceRetentionDays < 365 ||
  config.legal.evidenceRetentionDays > 10 * 365
) {
  throw new Error(
    '[FalconSync] CONSENT_EVIDENCE_RETENTION_DAYS debe estar entre 365 y 3650 días.',
  );
}

if (
  config.legal.anchorSecret &&
  config.legal.anchorSecret.length < 32
) {
  throw new Error(
    '[FalconSync] CONSENT_ANCHOR_SECRET debe tener al menos 32 caracteres.',
  );
}

if (config.checkIn.qrSecret && config.checkIn.qrSecret.length < 32) {
  throw new Error(
    '[FalconSync] CHECKIN_QR_SECRET debe tener al menos 32 caracteres.',
  );
}

if (config.mail.transport === 'smtp') {
  if (!config.mail.smtp.host) {
    throw new Error(
      '[FalconSync] MAIL_TRANSPORT=smtp exige SMTP_HOST. Configúralo en .env o en el gestor de secretos.',
    );
  }

  if (config.mail.smtp.port > 65535) {
    throw new Error('[FalconSync] SMTP_PORT debe ser un puerto válido.');
  }

  if (!config.mail.from.includes('@')) {
    throw new Error(
      '[FalconSync] MAIL_FROM debe incluir una dirección de correo válida.',
    );
  }

  if (config.mail.smtp.user && !config.mail.smtp.pass) {
    console.warn(
      '[FalconSync] SMTP_USER está definido pero SMTP_PASS está vacío: el proveedor rechazará la autenticación.',
    );
  }
}

if (nodeEnv === 'production' && config.mail.transport !== 'smtp') {
  throw new Error(
    '[FalconSync] En producción MAIL_TRANSPORT debe ser smtp: la verificación de correo es obligatoria y el buzón de desarrollo no envía mensajes.',
  );
}
