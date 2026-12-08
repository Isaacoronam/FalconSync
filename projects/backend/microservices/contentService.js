import mongoose from 'mongoose';
import AuditLog from '../databases/models/AuditLog.js';
import ContentProposal, {
  CONTENT_PROPOSAL_STATUSES,
} from '../databases/models/ContentProposal.js';
import Location from '../databases/models/Location.js';
import { HttpError } from '../helpers/HttpError.js';
import { hasCapability } from './authorizationService.js';
import {
  attachProposalToHistoricalReport,
  linkHistoricalReportToProposal,
  resolveHistoricalReportForProposal,
} from './historicalReportService.js';
import {
  notifyContentReviewedSafely,
  notifyContentSubmittedSafely,
  notifyHistoricalReportResolvedSafely,
} from './realtime/notificationService.js';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;
const MAX_TARGETS = 50;
const HTTP_URL_PATTERN = /^https?:\/\/[^\s]+$/i;

const EDITORIAL_FIELDS = Object.freeze([
  'historicalPeriod',
  'historicalStory',
  'whatIs',
  'interestingFacts',
  'visitorInfo',
  'contentSources',
  'contentCitations',
]);

function fail(status, code, message, details) {
  throw new HttpError(status, code, message, details);
}

function idOf(value) {
  if (value == null) {
    return null;
  }

  return String(value._id ?? value);
}

function requireVersion(version) {
  if (!Number.isInteger(version) || version < 0) {
    fail(428, 'VERSION_REQUIRED', 'Debes enviar la versión actual en If-Match');
  }
}

function parsePositiveInteger(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function textValue(value, field, max, { required = false } = {}) {
  if (value === undefined || value === null) {
    if (required) {
      fail(422, 'VALIDATION_ERROR', `El campo ${field} es obligatorio`);
    }
    return '';
  }

  if (typeof value !== 'string') {
    fail(422, 'VALIDATION_ERROR', `El campo ${field} debe ser texto`);
  }

  const text = value.trim();

  if (required && !text) {
    fail(422, 'VALIDATION_ERROR', `El campo ${field} es obligatorio`);
  }

  if (text.length > max) {
    fail(
      422,
      'VALIDATION_ERROR',
      `El campo ${field} no puede superar ${max} caracteres`,
    );
  }

  return text;
}

function urlValue(value, field) {
  if (typeof value !== 'string' || !value.trim()) {
    fail(422, 'VALIDATION_ERROR', `El campo ${field} es obligatorio`);
  }

  const url = value.trim();

  if (url.length > 500 || !HTTP_URL_PATTERN.test(url)) {
    fail(
      422,
      'VALIDATION_ERROR',
      `El campo ${field} debe ser una URL http(s) válida de hasta 500 caracteres`,
    );
  }

  return url;
}

function dateValue(value, field) {
  if (value === undefined || value === null || value === '') {
    return null;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    fail(422, 'VALIDATION_ERROR', `El campo ${field} no contiene una fecha válida`);
  }

  if (date.getTime() > Date.now() + 5 * 60_000) {
    fail(422, 'VALIDATION_ERROR', `El campo ${field} no puede estar en el futuro`);
  }

  return date.toISOString();
}

function textList(value, field, { maxItems, maxLength }) {
  if (value === undefined || value === null) {
    return [];
  }

  if (!Array.isArray(value)) {
    fail(422, 'VALIDATION_ERROR', `El campo ${field} debe ser una lista`);
  }

  if (value.length > maxItems) {
    fail(
      422,
      'VALIDATION_ERROR',
      `El campo ${field} no puede tener más de ${maxItems} elementos`,
    );
  }

  const items = value
    .map((item) => {
      if (typeof item !== 'string') {
        fail(422, 'VALIDATION_ERROR', `Cada elemento de ${field} debe ser texto`);
      }

      const text = item.trim();

      if (text.length > maxLength) {
        fail(
          422,
          'VALIDATION_ERROR',
          `Cada elemento de ${field} no puede superar ${maxLength} caracteres`,
        );
      }

      return text;
    })
    .filter(Boolean);

  return [...new Set(items)];
}

function citationList(value) {
  if (value === undefined || value === null) {
    return [];
  }

  if (!Array.isArray(value)) {
    fail(422, 'VALIDATION_ERROR', 'El campo contentCitations debe ser una lista');
  }

  if (value.length > 10) {
    fail(
      422,
      'VALIDATION_ERROR',
      'El campo contentCitations no puede tener más de 10 elementos',
    );
  }

  const citations = value.map((raw, index) => {
    if (!isPlainObject(raw)) {
      fail(
        422,
        'VALIDATION_ERROR',
        `La cita ${index + 1} de contentCitations no es válida`,
      );
    }

    return {
      title: textValue(raw.title, `contentCitations[${index}].title`, 240, {
        required: true,
      }),
      publisher: textValue(
        raw.publisher,
        `contentCitations[${index}].publisher`,
        160,
      ),
      author: textValue(raw.author, `contentCitations[${index}].author`, 160),
      url: urlValue(raw.url, `contentCitations[${index}].url`),
      publishedAt: dateValue(
        raw.publishedAt,
        `contentCitations[${index}].publishedAt`,
      ),
      accessedAt: dateValue(
        raw.accessedAt,
        `contentCitations[${index}].accessedAt`,
      ),
    };
  });

  const urls = citations.map((citation) => citation.url);

  if (new Set(urls).size !== urls.length) {
    fail(
      422,
      'VALIDATION_ERROR',
      'No se puede repetir la misma URL en las citas',
    );
  }

  return citations;
}

function editorialValues(source = {}) {
  return {
    historicalPeriod: textValue(
      source.historicalPeriod,
      'historicalPeriod',
      120,
    ),
    historicalStory: textValue(
      source.historicalStory,
      'historicalStory',
      10000,
    ),
    whatIs: textValue(source.whatIs, 'whatIs', 5000),
    interestingFacts: textList(
      source.interestingFacts,
      'interestingFacts',
      { maxItems: 8, maxLength: 280 },
    ),
    visitorInfo: textValue(source.visitorInfo, 'visitorInfo', 2000),
    contentSources: textList(source.contentSources, 'contentSources', {
      maxItems: 10,
      maxLength: 500,
    }).map((url, index) => urlValue(url, `contentSources[${index}]`)),
    contentCitations: citationList(source.contentCitations),
  };
}

function snapshotOf(location) {
  return editorialValues({
    historicalPeriod: location.historicalPeriod ?? '',
    historicalStory: location.historicalStory ?? '',
    whatIs: location.whatIs ?? '',
    interestingFacts: location.interestingFacts ?? [],
    visitorInfo: location.visitorInfo ?? '',
    contentSources: location.contentSources ?? [],
    contentCitations: location.contentCitations ?? [],
  });
}

function normalizeProposed(input, base) {
  if (input === undefined || input === null) {
    return editorialValues(base);
  }

  if (!isPlainObject(input)) {
    fail(422, 'VALIDATION_ERROR', 'El campo proposed debe ser un objeto');
  }

  const allowed = new Set(EDITORIAL_FIELDS);

  for (const field of Object.keys(input)) {
    if (!allowed.has(field)) {
      fail(
        422,
        'VALIDATION_ERROR',
        `El campo ${field} no es editable desde la mesa editorial`,
      );
    }
  }

  return editorialValues({ ...base, ...input });
}

function diffFields(base, proposed) {
  return EDITORIAL_FIELDS.filter(
    (field) => JSON.stringify(base?.[field]) !== JSON.stringify(proposed?.[field]),
  );
}

function toLocationFields(proposed) {
  return {
    historicalPeriod: proposed.historicalPeriod,
    historicalStory: proposed.historicalStory,
    whatIs: proposed.whatIs,
    interestingFacts: proposed.interestingFacts,
    visitorInfo: proposed.visitorInfo,
    contentSources: proposed.contentSources,
    contentCitations: proposed.contentCitations.map((citation) => ({
      ...citation,
      publishedAt: citation.publishedAt ? new Date(citation.publishedAt) : null,
      accessedAt: citation.accessedAt ? new Date(citation.accessedAt) : null,
    })),
  };
}

function publicProposal(document, { includeSnapshots = true } = {}) {
  const result = document.toJSON();
  const location = document.locationId;
  const author = document.authorId;
  const reviewer = document.reviewerId;
  const historicalReport = document.historicalReportId;

  result.locationId = idOf(location);
  result.authorId = idOf(author);
  result.reviewerId = idOf(reviewer);
  result.historicalReportId = idOf(historicalReport);
  result.location =
    location && typeof location === 'object' && location.title
      ? {
          id: idOf(location),
          title: location.title,
          slug: location.slug ?? null,
        }
      : null;
  result.author =
    author && typeof author === 'object' && author.name
      ? {
          id: idOf(author),
          name: author.name,
          surname: author.surname ?? '',
        }
      : null;
  result.reviewer =
    reviewer && typeof reviewer === 'object' && reviewer.name
      ? {
          id: idOf(reviewer),
          name: reviewer.name,
          surname: reviewer.surname ?? '',
        }
      : null;
  result.historicalReport =
    historicalReport &&
    typeof historicalReport === 'object' &&
    historicalReport.title
      ? {
          id: idOf(historicalReport),
          title: historicalReport.title,
          status: historicalReport.status ?? null,
          category: historicalReport.category ?? null,
        }
      : null;

  if (!includeSnapshots) {
    delete result.baseSnapshot;
    delete result.proposed;
  }

  return result;
}

function proposalQuery(id) {
  return ContentProposal.findById(id)
    .populate('locationId', 'title slug')
    .populate('authorId', 'name surname')
    .populate('reviewerId', 'name surname')
    .populate('historicalReportId', 'title status category');
}

async function loadProposal(id) {
  if (!mongoose.isValidObjectId(id)) {
    fail(404, 'NOT_FOUND', 'No se encontró la propuesta editorial');
  }

  const proposal = await proposalQuery(id);

  if (!proposal) {
    fail(404, 'NOT_FOUND', 'No se encontró la propuesta editorial');
  }

  return proposal;
}

function canReadProposal(proposal, actor) {
  if (idOf(proposal.authorId) === String(actor._id)) {
    return true;
  }

  if (!hasCapability(actor, 'content.review')) {
    return false;
  }

  // Un revisor no necesita leer borradores ajenos: solo propuestas enviadas o
  // ya revisadas. El autor conserva el acceso a su propio borrador.
  return proposal.status !== 'draft';
}

async function writeAudit({
  actor,
  proposal,
  action,
  summary,
  changedFields,
  context,
  session,
  required = false,
}) {
  const payload = {
    action,
    actor: actor._id,
    actorEmail: actor.email,
    entityType: 'ContentProposal',
    entityId: proposal._id,
    summary,
    metadata: {
      locationId: idOf(proposal.locationId),
      historicalReportId: idOf(proposal.historicalReportId),
      status: proposal.status,
      version: proposal.version,
      changedFields,
      correlationId: context?.correlationId ?? null,
    },
    ip: context?.ip,
    userAgent: context?.userAgent,
  };

  try {
    if (session) {
      await AuditLog.create([payload], { session });
    } else {
      await AuditLog.create(payload);
    }
  } catch (error) {
    if (required) {
      throw error;
    }

    console.error(
      '[FalconSync] No se pudo registrar la auditoría editorial:',
      error.message,
    );
  }
}

function inTransaction(work) {
  let session;

  return mongoose
    .startSession()
    .then((created) => {
      session = created;
      return session.withTransaction(async () => work(session));
    })
    .catch((error) => {
      if (
        error?.code === 20 ||
        /Transaction numbers are only allowed|replica set|mongos/i.test(
          error?.message ?? '',
        )
      ) {
        fail(
          503,
          'TRANSACTIONS_REQUIRED',
          'La aprobación editorial requiere MongoDB configurado como replica set',
        );
      }

      throw error;
    })
    .finally(() => session?.endSession());
}

export async function listContentTargets(query = {}) {
  const filters = {
    status: 'published',
    deletedAt: null,
  };
  const search = typeof query.q === 'string' ? query.q.trim() : '';

  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
    filters.$or = [
      { title: { $regex: escaped, $options: 'i' } },
      { slug: { $regex: escaped, $options: 'i' } },
    ];
  }

  const locations = await Location.find(filters)
    .sort({ title: 1 })
    .limit(MAX_TARGETS)
    .select('title slug historicalPeriod contentReviewedAt')
    .lean();

  return locations.map((location) => ({
    id: String(location._id),
    title: location.title,
    slug: location.slug,
    historicalPeriod: location.historicalPeriod ?? '',
    contentReviewedAt: location.contentReviewedAt ?? null,
  }));
}

export async function getContentTarget(id) {
  if (!mongoose.isValidObjectId(id)) {
    fail(404, 'NOT_FOUND', 'No se encontró el punto de interés');
  }

  const location = await Location.findOne({
    _id: id,
    status: 'published',
    deletedAt: null,
  });

  if (!location) {
    fail(404, 'NOT_FOUND', 'No se encontró el punto de interés');
  }

  return {
    id: String(location._id),
    title: location.title,
    slug: location.slug,
    historicalPeriod: location.historicalPeriod ?? '',
    contentReviewedAt: location.contentReviewedAt ?? null,
    fields: snapshotOf(location),
  };
}

export async function listContentProposals(actor, query = {}) {
  const page = parsePositiveInteger(query.page, 1);
  const limit = Math.min(
    parsePositiveInteger(query.limit, DEFAULT_PAGE_SIZE),
    MAX_PAGE_SIZE,
  );
  const scope = query.scope === 'review' ? 'review' : 'mine';
  const filter = {};

  if (scope === 'review') {
    if (!hasCapability(actor, 'content.review')) {
      fail(
        403,
        'FORBIDDEN',
        'No tienes permiso para revisar propuestas editoriales',
      );
    }

    filter.authorId = { $ne: actor._id };
    filter.status = 'submitted';
  } else {
    filter.authorId = actor._id;
  }

  if (query.status !== undefined) {
    if (!CONTENT_PROPOSAL_STATUSES.includes(query.status)) {
      fail(
        422,
        'VALIDATION_ERROR',
        'El estado de la propuesta editorial no es válido',
      );
    }

    filter.status = query.status;
  }

  if (query.locationId !== undefined && query.locationId !== '') {
    if (!mongoose.isValidObjectId(query.locationId)) {
      fail(422, 'VALIDATION_ERROR', 'El lugar de la propuesta no es válido');
    }

    filter.locationId = query.locationId;
  }

  const [documents, total] = await Promise.all([
    ContentProposal.find(filter)
      .sort({ updatedAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('locationId', 'title slug')
      .populate('authorId', 'name surname')
      .populate('reviewerId', 'name surname')
      .populate('historicalReportId', 'title status category'),
    ContentProposal.countDocuments(filter),
  ]);

  return {
    data: documents.map((document) =>
      publicProposal(document, { includeSnapshots: false }),
    ),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      scope,
    },
  };
}

export async function getContentProposal(id, actor) {
  const proposal = await loadProposal(id);

  if (!canReadProposal(proposal, actor)) {
    fail(403, 'FORBIDDEN', 'No tienes acceso a esta propuesta editorial');
  }

  return publicProposal(proposal);
}

export async function createContentProposal(
  input,
  actor,
  context = {},
) {
  if (!input?.locationId || !mongoose.isValidObjectId(input.locationId)) {
    fail(422, 'VALIDATION_ERROR', 'Debes seleccionar un punto de interés válido');
  }

  const location = await Location.findOne({
    _id: input.locationId,
    deletedAt: null,
  });

  if (!location) {
    fail(404, 'NOT_FOUND', 'No se encontró el punto de interés');
  }

  if (location.status !== 'published') {
    fail(
      409,
      'LOCATION_NOT_PUBLISHED',
      'Solo se propone contenido sobre fichas publicadas',
    );
  }

  const historicalReport = input.historicalReportId
    ? await linkHistoricalReportToProposal(
        input.historicalReportId,
        location._id,
        actor,
      )
    : null;

  const base = snapshotOf(location);
  const proposed = normalizeProposed(input.proposed, base);
  const changedFields = diffFields(base, proposed);

  if (changedFields.length === 0) {
    fail(
      409,
      'NO_CONTENT_CHANGES',
      'La propuesta no introduce cambios respecto de la ficha actual',
    );
  }

  const proposal = await ContentProposal.create({
    locationId: location._id,
    historicalReportId: historicalReport?._id ?? null,
    authorId: actor._id,
    baseSnapshot: base,
    proposed,
    changeSummary: textValue(input.changeSummary, 'changeSummary', 500),
  });

  if (historicalReport) {
    await attachProposalToHistoricalReport(historicalReport._id, proposal._id);
  }

  await writeAudit({
    actor,
    proposal,
    action: 'content.proposed',
    summary: `Propuesta editorial para ${location.title}`,
    changedFields,
    context,
  });

  return getContentProposal(proposal._id, actor);
}

export async function updateContentProposal(
  id,
  input,
  actor,
  expectedVersion,
  context = {},
) {
  requireVersion(expectedVersion);

  if (!mongoose.isValidObjectId(id)) {
    fail(404, 'NOT_FOUND', 'No se encontró la propuesta editorial');
  }

  const proposal = await ContentProposal.findById(id);

  if (!proposal) {
    fail(404, 'NOT_FOUND', 'No se encontró la propuesta editorial');
  }

  if (idOf(proposal.authorId) !== String(actor._id)) {
    fail(403, 'FORBIDDEN', 'Solo el autor puede editar su propuesta');
  }

  if (!['draft', 'rejected'].includes(proposal.status)) {
    fail(
      409,
      'CONTENT_NOT_EDITABLE',
      'Solo se edita una propuesta en borrador o rechazada',
    );
  }

  if (proposal.version !== expectedVersion) {
    fail(409, 'VERSION_CONFLICT', 'La propuesta cambió; vuelve a cargarla');
  }

  const proposed =
    input.proposed === undefined
      ? editorialValues(proposal.proposed)
      : normalizeProposed(input.proposed, proposal.proposed);
  const changedFields = diffFields(proposal.baseSnapshot, proposed);

  if (changedFields.length === 0) {
    fail(
      409,
      'NO_CONTENT_CHANGES',
      'La propuesta no introduce cambios respecto de la ficha original',
    );
  }

  const wasRejected = proposal.status === 'rejected';
  proposal.proposed = proposed;
  proposal.changeSummary =
    input.changeSummary === undefined
      ? proposal.changeSummary
      : textValue(input.changeSummary, 'changeSummary', 500);
  proposal.version += 1;

  if (wasRejected) {
    proposal.status = 'draft';
    proposal.reviewComment = '';
    proposal.reviewerId = null;
    proposal.reviewedAt = null;
    proposal.submittedAt = null;
  }

  await proposal.save();

  await writeAudit({
    actor,
    proposal,
    action: wasRejected ? 'content.reopened' : 'content.updated',
    summary: wasRejected
      ? 'Propuesta editorial reabierta tras el rechazo'
      : 'Propuesta editorial actualizada',
    changedFields,
    context,
  });

  return getContentProposal(proposal._id, actor);
}

export async function submitContentProposal(
  id,
  actor,
  expectedVersion,
  context = {},
) {
  requireVersion(expectedVersion);

  if (!mongoose.isValidObjectId(id)) {
    fail(404, 'NOT_FOUND', 'No se encontró la propuesta editorial');
  }

  const proposal = await ContentProposal.findById(id);

  if (!proposal) {
    fail(404, 'NOT_FOUND', 'No se encontró la propuesta editorial');
  }

  if (idOf(proposal.authorId) !== String(actor._id)) {
    fail(403, 'FORBIDDEN', 'Solo el autor puede enviar su propuesta');
  }

  if (!['draft', 'rejected'].includes(proposal.status)) {
    fail(
      409,
      'CONTENT_NOT_SUBMITTABLE',
      'Solo se envía una propuesta en borrador o rechazada',
    );
  }

  if (proposal.version !== expectedVersion) {
    fail(409, 'VERSION_CONFLICT', 'La propuesta cambió; vuelve a cargarla');
  }

  const changedFields = diffFields(
    proposal.baseSnapshot,
    proposal.proposed,
  );

  if (changedFields.length === 0) {
    fail(
      409,
      'NO_CONTENT_CHANGES',
      'La propuesta no introduce cambios respecto de la ficha original',
    );
  }

  if ((proposal.changeSummary ?? '').trim().length < 10) {
    fail(
      422,
      'VALIDATION_ERROR',
      'Escribe un resumen de al menos 10 caracteres antes de enviar la propuesta',
    );
  }

  proposal.status = 'submitted';
  proposal.submittedAt = new Date();
  proposal.reviewComment = '';
  proposal.reviewerId = null;
  proposal.reviewedAt = null;
  proposal.version += 1;
  await proposal.save();

  await writeAudit({
    actor,
    proposal,
    action: 'content.submitted',
    summary: 'Propuesta editorial enviada a revisión',
    changedFields,
    context,
  });

  const detail = await getContentProposal(proposal._id, actor);
  notifyContentSubmittedSafely(detail, actor._id);
  return detail;
}

async function approveProposal(
  id,
  actor,
  expectedVersion,
  comment,
  context,
) {
  const result = await inTransaction(async (session) => {
    const proposal = await ContentProposal.findById(id).session(session);

    if (!proposal) {
      fail(404, 'NOT_FOUND', 'No se encontró la propuesta editorial');
    }

    if (proposal.status !== 'submitted') {
      fail(
        409,
        'CONTENT_NOT_REVIEWABLE',
        'Solo se revisa una propuesta enviada',
      );
    }

    if (proposal.version !== expectedVersion) {
      fail(409, 'VERSION_CONFLICT', 'La propuesta cambió; vuelve a cargarla');
    }

    if (idOf(proposal.authorId) === String(actor._id)) {
      fail(
        403,
        'SELF_REVIEW_FORBIDDEN',
        'No puedes aprobar tu propia propuesta editorial',
      );
    }

    const location = await Location.findOne({
      _id: proposal.locationId,
      deletedAt: null,
    }).session(session);

    if (!location) {
      fail(404, 'NOT_FOUND', 'No se encontró el punto de interés de la propuesta');
    }

    const current = snapshotOf(location);
    const changedFields = diffFields(
      proposal.baseSnapshot,
      proposal.proposed,
    );
    const staleFields = changedFields.filter(
      (field) =>
        JSON.stringify(current[field]) !==
        JSON.stringify(proposal.baseSnapshot[field]),
    );

    if (staleFields.length > 0) {
      fail(
        409,
        'CONTENT_STALE',
        'La ficha cambió mientras la propuesta estaba en revisión; actualiza la propuesta antes de aprobarla',
        { fields: staleFields },
      );
    }

    const now = new Date();
    location.set({
      ...toLocationFields(proposal.proposed),
      contentReviewedAt: now,
      updatedBy: actor._id,
    });
    await location.save({ session });

    proposal.status = 'approved';
    proposal.reviewerId = actor._id;
    proposal.reviewedAt = now;
    proposal.appliedAt = now;
    proposal.reviewComment = comment;
    proposal.version += 1;
    await proposal.save({ session });

    const historicalReport = await resolveHistoricalReportForProposal(
      proposal,
      actor,
      session,
      context,
    );

    await writeAudit({
      actor,
      proposal,
      action: 'content.approved',
      summary: `Contenido aprobado para ${location.title}`,
      changedFields,
      context,
      session,
      required: true,
    });

    return { proposal, historicalReport };
  });

  const detail = await getContentProposal(result.proposal._id, actor);
  notifyContentReviewedSafely(detail, actor._id);

  if (result.historicalReport) {
    notifyHistoricalReportResolvedSafely(result.historicalReport, actor._id);
  }

  return detail;
}

async function rejectProposal(
  id,
  actor,
  expectedVersion,
  comment,
  context,
) {
  if (!mongoose.isValidObjectId(id)) {
    fail(404, 'NOT_FOUND', 'No se encontró la propuesta editorial');
  }

  const proposal = await ContentProposal.findById(id);

  if (!proposal) {
    fail(404, 'NOT_FOUND', 'No se encontró la propuesta editorial');
  }

  if (proposal.status !== 'submitted') {
    fail(409, 'CONTENT_NOT_REVIEWABLE', 'Solo se revisa una propuesta enviada');
  }

  if (proposal.version !== expectedVersion) {
    fail(409, 'VERSION_CONFLICT', 'La propuesta cambió; vuelve a cargarla');
  }

  if (idOf(proposal.authorId) === String(actor._id)) {
    fail(
      403,
      'SELF_REVIEW_FORBIDDEN',
      'No puedes rechazar tu propia propuesta editorial',
    );
  }

  if (comment.trim().length < 10) {
    fail(
      422,
      'VALIDATION_ERROR',
      'Explica en al menos 10 caracteres por qué rechazas la propuesta',
    );
  }

  const changedFields = diffFields(
    proposal.baseSnapshot,
    proposal.proposed,
  );

  proposal.status = 'rejected';
  proposal.reviewerId = actor._id;
  proposal.reviewedAt = new Date();
  proposal.reviewComment = comment;
  proposal.version += 1;
  await proposal.save();

  await writeAudit({
    actor,
    proposal,
    action: 'content.rejected',
    summary: 'Propuesta editorial rechazada',
    changedFields,
    context,
  });

  const detail = await getContentProposal(proposal._id, actor);
  notifyContentReviewedSafely(detail, actor._id);
  return detail;
}

export async function reviewContentProposal(
  id,
  input,
  actor,
  expectedVersion,
  context = {},
) {
  requireVersion(expectedVersion);

  if (!hasCapability(actor, 'content.review')) {
    fail(
      403,
      'FORBIDDEN',
      'No tienes permiso para revisar propuestas editoriales',
    );
  }

  if (!mongoose.isValidObjectId(id)) {
    fail(404, 'NOT_FOUND', 'No se encontró la propuesta editorial');
  }

  if (!['approve', 'reject'].includes(input?.decision)) {
    fail(422, 'VALIDATION_ERROR', 'La decisión debe ser approve o reject');
  }

  const comment = textValue(input.comment, 'comment', 1000);

  if (input.decision === 'approve') {
    return approveProposal(
      id,
      actor,
      expectedVersion,
      comment,
      context,
    );
  }

  return rejectProposal(
    id,
    actor,
    expectedVersion,
    comment,
    context,
  );
}
