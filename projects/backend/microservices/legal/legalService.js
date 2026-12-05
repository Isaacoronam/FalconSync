import crypto from 'node:crypto';
import { config } from '../../helpers/env.js';
import { HttpError } from '../../helpers/HttpError.js';
import LegalDocument from '../../databases/models/LegalDocument.js';
import ConsentRecord from '../../databases/models/ConsentRecord.js';
import ConsentChallenge from '../../databases/models/ConsentChallenge.js';
import ConsentEvidence from '../../databases/models/ConsentEvidence.js';
import ConsentAnchor from '../../databases/models/ConsentAnchor.js';
import User from '../../databases/models/User.js';
import { LEGAL_DOCUMENT_SEEDS } from './legalDocuments.js';

export const CONSENT_DOCUMENT_SLUGS = ['terminos', 'privacidad'];

const DOCUMENT_ORDER = new Map([
  ['aviso-legal', 0],
  ['terminos', 1],
  ['privacidad', 2],
  ['cookies', 3],
  ['reembolsos', 4],
]);

const PROFILE_CACHE_MS = 60 * 1000;
let profileCache = null;
let anchorSecretWarningShown = false;

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function hmacHex(secret, value) {
  return crypto.createHmac('sha256', secret).update(value).digest('hex');
}

function canonicalize(value) {
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalize(item)).join(',')}]`;
  }

  if (value && typeof value === 'object') {
    const keys = Object.keys(value).sort();
    return `{${keys
      .map((key) => `${JSON.stringify(key)}:${canonicalize(value[key])}`)
      .join(',')}}`;
  }

  return JSON.stringify(value);
}

function contentPayload(seed) {
  return {
    slug: seed.slug,
    title: seed.title,
    summary: seed.summary,
    version: seed.version,
    effectiveAt:
      seed.effectiveAt instanceof Date
        ? seed.effectiveAt.toISOString()
        : new Date(seed.effectiveAt).toISOString(),
    sections: seed.sections,
  };
}

export function hashLegalContent(seed) {
  return sha256(canonicalize(contentPayload(seed)));
}

function compareVersions(left, right) {
  const leftParts = left.split('.').map(Number);
  const rightParts = right.split('.').map(Number);

  for (let index = 0; index < 3; index += 1) {
    if (leftParts[index] !== rightParts[index]) {
      return leftParts[index] - rightParts[index];
    }
  }

  return 0;
}

function latestSeedsBySlug() {
  const latest = new Map();

  for (const seed of LEGAL_DOCUMENT_SEEDS) {
    const current = latest.get(seed.slug);

    if (!current || compareVersions(seed.version, current.version) > 0) {
      latest.set(seed.slug, seed);
    }
  }

  return latest;
}

export function invalidateLegalCache() {
  profileCache = null;
}

/**
 * Publica las versiones declaradas en código sin sobrescribir una versión ya
 * existente. Si el texto cambió sin subir la versión, aborta: la inmutabilidad
 * es lo que permite demostrar qué se aceptó.
 */
export async function ensureLegalDocuments() {
  const now = new Date();
  const latest = latestSeedsBySlug();
  const operations = LEGAL_DOCUMENT_SEEDS.map((seed) => {
    const isLatest = latest.get(seed.slug).version === seed.version;

    return {
      updateOne: {
        filter: { slug: seed.slug, version: seed.version },
        update: {
          $setOnInsert: {
            ...contentPayload(seed),
            contentHash: hashLegalContent(seed),
            status: isLatest ? 'published' : 'archived',
            publishedAt: now,
          },
        },
        upsert: true,
      },
    };
  });

  await LegalDocument.bulkWrite(operations, { ordered: true });

  for (const [slug, seed] of latest) {
    const existing = await LegalDocument.findOne({
      slug,
      version: seed.version,
    });

    if (existing && existing.contentHash !== hashLegalContent(seed)) {
      throw new Error(
        `[FalconSync] El documento legal ${slug} v${seed.version} cambió sin subir la versión. Crea una versión nueva antes de arrancar.`,
      );
    }

    await LegalDocument.updateMany(
      { slug, status: 'published', version: { $ne: seed.version } },
      { $set: { status: 'archived' } },
    );
  }

  invalidateLegalCache();
}

function serializeDocument(document) {
  return {
    id: document._id.toString(),
    slug: document.slug,
    title: document.title,
    summary: document.summary,
    version: document.version,
    effectiveAt: document.effectiveAt,
    contentHash: document.contentHash,
    sections: document.sections,
    publishedAt: document.publishedAt,
  };
}

export async function getPublishedDocuments() {
  const documents = await LegalDocument.find({ status: 'published' }).lean();

  return documents
    .sort(
      (left, right) =>
        (DOCUMENT_ORDER.get(left.slug) ?? 99) -
          (DOCUMENT_ORDER.get(right.slug) ?? 99) ||
        left.slug.localeCompare(right.slug),
    )
    .map(serializeDocument);
}

export async function getPublishedDocument(slug) {
  const document = await LegalDocument.findOne({
    slug,
    status: 'published',
  }).lean();

  if (!document) {
    throw new HttpError(
      404,
      'LEGAL_DOCUMENT_NOT_FOUND',
      'El documento legal no existe o no está publicado',
    );
  }

  return serializeDocument(document);
}

export async function getConsentDocuments() {
  const documents = await LegalDocument.find({
    slug: { $in: CONSENT_DOCUMENT_SLUGS },
    status: 'published',
  }).lean();

  const bySlug = new Map(documents.map((document) => [document.slug, document]));
  const ordered = CONSENT_DOCUMENT_SLUGS.map((slug) => bySlug.get(slug)).filter(
    Boolean,
  );

  if (ordered.length !== CONSENT_DOCUMENT_SLUGS.length) {
    throw new HttpError(
      503,
      'LEGAL_DOCUMENTS_NOT_READY',
      'Los documentos legales aún no están publicados',
    );
  }

  return ordered.map(serializeDocument);
}

export async function getRequiredConsentProfile() {
  if (profileCache && profileCache.expiresAt > Date.now()) {
    return profileCache.value;
  }

  const documents = await getConsentDocuments();
  const profileSource = documents
    .map(
      (document) =>
        `${document.slug}@${document.version}#${document.contentHash}`,
    )
    .join('|');

  const value = {
    hash: sha256(profileSource),
    documents: documents.map((document) => ({
      slug: document.slug,
      title: document.title,
      version: document.version,
      contentHash: document.contentHash,
      effectiveAt: document.effectiveAt,
    })),
  };

  profileCache = {
    value,
    expiresAt: Date.now() + PROFILE_CACHE_MS,
  };

  return value;
}

function anchorSecret() {
  if (config.legal.anchorSecret) {
    return config.legal.anchorSecret;
  }

  if (!anchorSecretWarningShown && config.nodeEnv !== 'test') {
    anchorSecretWarningShown = true;
    console.warn(
      '[FalconSync] CONSENT_ANCHOR_SECRET no está definido. Se deriva del secreto de acceso; configura uno propio antes de desplegar.',
    );
  }

  return hmacHex(
    config.auth.accessSecret,
    'falconsync-consent-anchor-secret-v1',
  );
}

export function hashIp(ip) {
  const value = typeof ip === 'string' ? ip.trim().slice(0, 90) : '';
  return hmacHex(anchorSecret(), `consent-ip:${value}`);
}

export function requestContext(request) {
  const ip = request.ip?.slice(0, 90) ?? '';

  return {
    ip,
    ipHash: hashIp(ip),
    userAgent: request.get('user-agent')?.slice(0, 500) ?? '',
    acceptLanguage: request.get('accept-language')?.slice(0, 200) ?? '',
    origin: request.get('origin')?.slice(0, 300) ?? '',
  };
}

export function hashChallengeToken(token) {
  return sha256(token);
}

export async function createChallenge({
  user,
  purpose,
  email,
  request,
  ttlMinutes,
}) {
  const token = crypto.randomBytes(32).toString('base64url');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlMinutes * 60 * 1000);

  // Un solo token activo por usuario y propósito: reenviar el correo o volver
  // a iniciar sesión invalida el anterior.
  await ConsentChallenge.updateMany(
    { user: user._id, purpose, usedAt: null },
    { $set: { usedAt: now } },
  );

  const challenge = await ConsentChallenge.create({
    user: user._id,
    purpose,
    tokenHash: hashChallengeToken(token),
    email,
    expiresAt,
    requestIp: request.ip?.slice(0, 90) ?? '',
    userAgent: request.get('user-agent')?.slice(0, 500) ?? '',
  });

  return { token, expiresAt, challenge };
}

export async function consumeChallenge({ token, purpose }) {
  if (typeof token !== 'string' || token.length < 20 || token.length > 200) {
    throw new HttpError(
      400,
      'INVALID_OR_EXPIRED_TOKEN',
      'El enlace no es válido o ha expirado. Solicita uno nuevo.',
    );
  }

  const now = new Date();
  const challenge = await ConsentChallenge.findOneAndUpdate(
    {
      tokenHash: hashChallengeToken(token),
      purpose,
      usedAt: null,
      expiresAt: { $gt: now },
    },
    { $set: { usedAt: now } },
    { returnDocument: 'before' },
  );

  if (!challenge) {
    throw new HttpError(
      400,
      'INVALID_OR_EXPIRED_TOKEN',
      'El enlace no es válido o ha expirado. Solicita uno nuevo.',
    );
  }

  return challenge;
}

function recordsForDocuments(userId, documents) {
  return ConsentRecord.find({
    user: userId,
    $or: documents.map((document) => ({
      documentSlug: document.slug,
      documentVersion: document.version,
    })),
  });
}

async function createEvidence({ user, request, now }) {
  const context = requestContext(request);
  const retentionExpiresAt = new Date(
    now.getTime() + config.legal.evidenceRetentionDays * 24 * 60 * 60 * 1000,
  );

  return ConsentEvidence.create({
    user: user._id,
    ip: config.legal.storeRawIp ? context.ip : undefined,
    ipHash: context.ipHash,
    userAgent: context.userAgent,
    acceptLanguage: context.acceptLanguage,
    origin: context.origin,
    requestedAt: now,
    retentionExpiresAt,
  });
}

export async function recordConsent({
  user,
  documents,
  method,
  request,
  challenge = null,
}) {
  if (!user.emailVerifiedAt) {
    throw new HttpError(
      409,
      'EMAIL_NOT_VERIFIED',
      'Debes verificar tu correo electrónico antes de aceptar los documentos legales.',
    );
  }

  const existing = await recordsForDocuments(user._id, documents).lean();
  const existingKeys = new Set(
    existing.map((record) => `${record.documentSlug}@${record.documentVersion}`),
  );
  const pending = documents.filter(
    (document) =>
      !existingKeys.has(`${document.slug}@${document.version}`),
  );

  if (pending.length === 0) {
    return { records: existing, evidence: null, created: false };
  }

  const now = new Date();
  const evidence = await createEvidence({ user, request, now });
  const context = requestContext(request);

  for (const document of pending) {
    try {
      await ConsentRecord.create({
        user: user._id,
        document: document.id,
        documentSlug: document.slug,
        documentTitle: document.title,
        documentVersion: document.version,
        contentHash: document.contentHash,
        effectiveAt: document.effectiveAt,
        subjectEmail: user.email,
        subjectEmailVerified: true,
        emailVerifiedAt: user.emailVerifiedAt,
        accepted: true,
        acceptedAt: now,
        method,
        evidence: evidence._id,
        challenge: challenge?._id ?? null,
        ipHash: context.ipHash,
        userAgent: context.userAgent,
      });
    } catch (error) {
      // Si otra petición simultánea ya insertó el mismo documento, el índice
      // único evita duplicados y el consentimiento sigue siendo válido.
      if (error?.code !== 11000) {
        throw error;
      }
    }
  }

  const records = await recordsForDocuments(user._id, documents).lean();

  return { records, evidence, created: true };
}

export async function markUserConsented({ user, profile }) {
  const now = new Date();
  const emailVerifiedAt = user.emailVerifiedAt ?? now;

  await User.updateOne(
    { _id: user._id },
    {
      $set: {
        accountStatus: 'active',
        isActive: true,
        emailVerifiedAt,
        legalConsentAt: now,
        legalConsentProfile: profile.hash,
      },
    },
  );

  user.accountStatus = 'active';
  user.emailVerifiedAt = emailVerifiedAt;
  user.legalConsentAt = now;
  user.legalConsentProfile = profile.hash;

  return user;
}

export async function acceptCurrentDocuments({
  user,
  acceptedTerms,
  acceptedPrivacy,
  termsVersion,
  privacyVersion,
  request,
  method,
  challenge = null,
}) {
  if (acceptedTerms !== true || acceptedPrivacy !== true) {
    throw new HttpError(
      400,
      'CONSENT_REQUIRED',
      'Debes aceptar los Términos y la Política de Privacidad por separado.',
    );
  }

  const profile = await getRequiredConsentProfile();
  const documents = await getConsentDocuments();
  const terms = documents.find((document) => document.slug === 'terminos');
  const privacy = documents.find((document) => document.slug === 'privacidad');

  if (
    termsVersion !== terms.version ||
    privacyVersion !== privacy.version
  ) {
    throw new HttpError(
      409,
      'LEGAL_DOCUMENTS_CHANGED',
      'Los documentos legales cambiaron. Revisa la versión vigente antes de aceptar.',
    );
  }

  const { records, evidence, created } = await recordConsent({
    user,
    documents,
    method,
    request,
    challenge,
  });

  await markUserConsented({ user, profile });

  return { records, evidence, created, profile, documents };
}

export async function getLegalStatus(user) {
  const profile = await getRequiredConsentProfile();
  const documents = await getConsentDocuments();
  const records = await ConsentRecord.find({
    user: user._id,
    documentSlug: { $in: CONSENT_DOCUMENT_SLUGS },
  })
    .sort({ acceptedAt: -1 })
    .lean();

  const acceptedKeys = new Set(
    records.map(
      (record) => `${record.documentSlug}@${record.documentVersion}`,
    ),
  );

  const accepted = documents
    .filter((document) =>
      acceptedKeys.has(`${document.slug}@${document.version}`),
    )
    .map((document) => ({
      slug: document.slug,
      title: document.title,
      version: document.version,
      acceptedAt:
        records.find(
          (record) =>
            record.documentSlug === document.slug &&
            record.documentVersion === document.version,
        )?.acceptedAt ?? null,
    }));

  const pending = documents
    .filter(
      (document) =>
        !acceptedKeys.has(`${document.slug}@${document.version}`),
    )
    .map((document) => ({
      slug: document.slug,
      title: document.title,
      version: document.version,
      contentHash: document.contentHash,
    }));

  return {
    profileHash: profile.hash,
    accountStatus: user.accountStatus ?? 'legacy',
    emailVerified: Boolean(user.emailVerifiedAt),
    legalConsentAt: user.legalConsentAt ?? null,
    documents: documents.map((document) => ({
      slug: document.slug,
      title: document.title,
      version: document.version,
      contentHash: document.contentHash,
    })),
    accepted,
    pending,
    reconsentRequired:
      Boolean(user.emailVerifiedAt) && pending.length > 0,
  };
}

export async function assertCurrentConsent(user, request) {
  if (!user || user.accountStatus !== 'active') {
    return;
  }

  const method = request.method?.toUpperCase() ?? 'GET';

  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    return;
  }

  // Los endpoints legales y de cuenta deben seguir accesibles para poder
  // completar el re-consentimiento o cerrar sesión.
  if (
    request.originalUrl?.startsWith('/api/legal/') ||
    request.originalUrl?.startsWith('/api/auth/')
  ) {
    return;
  }

  const profile = await getRequiredConsentProfile();

  if (user.legalConsentProfile !== profile.hash) {
    throw new HttpError(
      403,
      'LEGAL_RECONSENT_REQUIRED',
      'Debes aceptar la versión vigente de los Términos y la Política de Privacidad para continuar.',
    );
  }

  if (!user.emailVerifiedAt) {
    throw new HttpError(
      403,
      'EMAIL_VERIFICATION_REQUIRED',
      'Debes verificar tu correo electrónico para continuar.',
    );
  }
}

function recordLeaf(record) {
  return sha256(
    canonicalize({
      id: record._id.toString(),
      user: record.user.toString(),
      documentSlug: record.documentSlug,
      documentVersion: record.documentVersion,
      contentHash: record.contentHash,
      subjectEmail: record.subjectEmail,
      subjectEmailVerified: record.subjectEmailVerified,
      emailVerifiedAt: record.emailVerifiedAt.toISOString(),
      accepted: record.accepted,
      acceptedAt: record.acceptedAt.toISOString(),
      method: record.method,
      evidence: record.evidence.toString(),
    }),
  );
}

function merkleRoot(leaves) {
  if (leaves.length === 0) {
    throw new Error('No se puede calcular un Merkle root sin hojas');
  }

  let level = [...leaves].sort();

  while (level.length > 1) {
    const next = [];

    for (let index = 0; index < level.length; index += 2) {
      const left = level[index];
      const right = level[index + 1] ?? left;
      next.push(sha256(`${left}${right}`));
    }

    level = next;
  }

  return level[0];
}

function anchorPayload(anchor) {
  return [
    anchor.dayKey,
    anchor.from.toISOString(),
    anchor.to.toISOString(),
    anchor.recordCount,
    anchor.merkleRoot,
    anchor.previousAnchorHash ?? '',
  ].join('|');
}

export async function createAnchor(dayKey, { allowCurrentDay = false } = {}) {
  if (typeof dayKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dayKey)) {
    throw new HttpError(
      400,
      'INVALID_ANCHOR_DAY',
      'El día debe tener el formato YYYY-MM-DD',
    );
  }

  const from = new Date(`${dayKey}T00:00:00.000Z`);

  if (Number.isNaN(from.getTime())) {
    throw new HttpError(400, 'INVALID_ANCHOR_DAY', 'El día no es válido');
  }

  const todayKey = new Date().toISOString().slice(0, 10);

  if (!allowCurrentDay && dayKey >= todayKey) {
    throw new HttpError(
      400,
      'ANCHOR_DAY_NOT_CLOSED',
      'Solo se pueden anclar días completos. Usa una fecha anterior a hoy (UTC).',
    );
  }

  const existing = await ConsentAnchor.findOne({ dayKey });

  if (existing) {
    throw new HttpError(
      409,
      'ANCHOR_ALREADY_EXISTS',
      'Ese día ya tiene un ancla de consentimiento',
    );
  }

  const laterAnchor = await ConsentAnchor.findOne({ dayKey: { $gt: dayKey } })
    .sort({ dayKey: 1 })
    .lean();

  if (laterAnchor) {
    throw new HttpError(
      409,
      'ANCHOR_OUT_OF_ORDER',
      `No se puede anclar ${dayKey} después de ${laterAnchor.dayKey}: el encadenamiento quedaría roto.`,
    );
  }

  const to = new Date(from.getTime() + 24 * 60 * 60 * 1000);
  const records = await ConsentRecord.find({
    acceptedAt: { $gte: from, $lt: to },
  })
    .sort({ _id: 1 })
    .lean();

  if (records.length === 0) {
    throw new HttpError(
      404,
      'NO_CONSENT_RECORDS',
      'No hay consentimientos registrados en ese día',
    );
  }

  const root = merkleRoot(records.map(recordLeaf));
  const previous = await ConsentAnchor.findOne({
    dayKey: { $lt: dayKey },
  })
    .sort({ dayKey: -1 })
    .lean();

  const payload = anchorPayload({
    dayKey,
    from,
    to,
    recordCount: records.length,
    merkleRoot: root,
    previousAnchorHash: previous?.hmac ?? null,
  });

  const anchor = await ConsentAnchor.create({
    dayKey,
    from,
    to,
    recordCount: records.length,
    merkleRoot: root,
    previousAnchor: previous?._id ?? null,
    previousAnchorHash: previous?.hmac ?? null,
    hmac: hmacHex(anchorSecret(), payload),
  });

  await ConsentRecord.updateMany(
    { _id: { $in: records.map((record) => record._id) } },
    { $set: { anchor: anchor._id } },
  );

  return anchor.toJSON();
}

export async function verifyAnchor(anchorId) {
  const anchor = await ConsentAnchor.findById(anchorId);

  if (!anchor) {
    throw new HttpError(404, 'ANCHOR_NOT_FOUND', 'El ancla no existe');
  }

  const records = await ConsentRecord.find({ anchor: anchor._id })
    .sort({ _id: 1 })
    .lean();
  const expectedRoot =
    records.length > 0 ? merkleRoot(records.map(recordLeaf)) : null;
  const expectedHmac = hmacHex(anchorSecret(), anchorPayload(anchor));
  const uncoveredRecords = await ConsentRecord.countDocuments({
    acceptedAt: { $gte: anchor.from, $lt: anchor.to },
    anchor: null,
  });

  return {
    valid:
      records.length === anchor.recordCount &&
      expectedRoot === anchor.merkleRoot &&
      expectedHmac === anchor.hmac &&
      uncoveredRecords === 0,
    anchor: anchor.toJSON(),
    recordCount: records.length,
    expectedRoot,
    rootMatch: expectedRoot === anchor.merkleRoot,
    hmacMatch: expectedHmac === anchor.hmac,
    uncoveredRecords,
  };
}

export async function getConsentCertificate(recordId) {
  const record = await ConsentRecord.findById(recordId).lean();

  if (!record) {
    throw new HttpError(
      404,
      'CONSENT_RECORD_NOT_FOUND',
      'El registro de consentimiento no existe',
    );
  }

  const evidence = await ConsentEvidence.findById(record.evidence).lean();
  const anchor = record.anchor
    ? await ConsentAnchor.findById(record.anchor).lean()
    : null;
  const anchorVerification = anchor
    ? await verifyAnchor(anchor._id)
    : null;

  return {
    generatedAt: new Date().toISOString(),
    certificateType: 'constancia-interna-de-consentimiento',
    notice:
      'Constancia generada por FalconSync a partir de sus registros internos. No sustituye una certificación notarial ni una pericia judicial.',
    record: {
      id: record._id.toString(),
      user: record.user.toString(),
      documentSlug: record.documentSlug,
      documentTitle: record.documentTitle,
      documentVersion: record.documentVersion,
      contentHash: record.contentHash,
      effectiveAt: record.effectiveAt,
      subjectEmail: record.subjectEmail,
      subjectEmailVerified: record.subjectEmailVerified,
      emailVerifiedAt: record.emailVerifiedAt,
      accepted: record.accepted,
      acceptedAt: record.acceptedAt,
      method: record.method,
      ipHash: record.ipHash,
      userAgent: record.userAgent,
    },
    evidence: evidence
      ? {
          id: evidence._id.toString(),
          ipHash: evidence.ipHash,
          userAgent: evidence.userAgent,
          acceptLanguage: evidence.acceptLanguage,
          origin: evidence.origin,
          requestedAt: evidence.requestedAt,
          retentionExpiresAt: evidence.retentionExpiresAt,
          rawIpStoredSeparately: true,
        }
      : null,
    anchor: anchor
      ? {
          id: anchor._id.toString(),
          dayKey: anchor.dayKey,
          merkleRoot: anchor.merkleRoot,
          hmac: anchor.hmac,
          recordCount: anchor.recordCount,
          previousAnchorHash: anchor.previousAnchorHash,
        }
      : null,
    anchorVerification,
  };
}

export async function listConsentRecords({
  email,
  from,
  to,
  documentSlug,
  page = 1,
  pageSize = 20,
}) {
  const filter = {};

  if (typeof email === 'string' && email.trim()) {
    filter.subjectEmail = {
      $regex: email.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      $options: 'i',
    };
  }

  if (documentSlug) {
    filter.documentSlug = documentSlug;
  }

  if (from || to) {
    filter.acceptedAt = {};

    if (from) {
      filter.acceptedAt.$gte = from;
    }

    if (to) {
      filter.acceptedAt.$lte = to;
    }
  }

  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeSize = Math.min(
    50,
    Math.max(1, Number.parseInt(pageSize, 10) || 20),
  );
  const [records, total] = await Promise.all([
    ConsentRecord.find(filter)
      .sort({ acceptedAt: -1 })
      .skip((safePage - 1) * safeSize)
      .limit(safeSize)
      .lean(),
    ConsentRecord.countDocuments(filter),
  ]);

  return {
    records: records.map((record) => ({
      ...record,
      id: record._id.toString(),
      _id: undefined,
    })),
    total,
    page: safePage,
    pageSize: safeSize,
  };
}

export async function exportConsentRecords({ from, to } = {}) {
  const filter = {};

  if (from || to) {
    filter.acceptedAt = {};

    if (from) {
      filter.acceptedAt.$gte = from;
    }

    if (to) {
      filter.acceptedAt.$lte = to;
    }
  }

  const [records, anchors] = await Promise.all([
    ConsentRecord.find(filter).sort({ acceptedAt: 1 }).lean(),
    ConsentAnchor.find().sort({ dayKey: 1 }).lean(),
  ]);

  return {
    generatedAt: new Date().toISOString(),
    project: 'FalconSync',
    notice:
      'Exportación interna de registros de consentimiento. No incluye la IP completa; esa evidencia se conserva por separado.',
    records: records.map((record) => ({
      ...record,
      id: record._id.toString(),
      _id: undefined,
    })),
    anchors: anchors.map((anchor) => ({
      ...anchor,
      id: anchor._id.toString(),
      _id: undefined,
    })),
  };
}
