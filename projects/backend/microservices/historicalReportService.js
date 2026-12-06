import mongoose from 'mongoose';
import AuditLog from '../databases/models/AuditLog.js';
import HistoricalReport, {
  HISTORICAL_REPORT_CATEGORIES,
  HISTORICAL_REPORT_PRIORITIES,
  HISTORICAL_REPORT_STATUSES,
} from '../databases/models/HistoricalReport.js';
import Location from '../databases/models/Location.js';
import { HttpError } from '../helpers/HttpError.js';
import { hasCapability } from './authorizationService.js';
import {
  notifyHistoricalReportCreatedSafely,
  notifyHistoricalReportReviewedSafely,
} from './realtime/notificationService.js';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;
const MAX_SOURCE_REFS = 5;
const HTTP_URL_PATTERN = /^https?:\/\/[^\s]+$/i;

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

function textValue(value, field, max, { required = false, min = 0 } = {}) {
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

  if (text.length < min) {
    fail(
      422,
      'VALIDATION_ERROR',
      `El campo ${field} debe tener al menos ${min} caracteres`,
    );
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

function enumValue(value, field, allowed, fallback = null) {
  if (value === undefined || value === null || value === '') {
    return fallback;
  }

  if (!allowed.includes(value)) {
    fail(422, 'VALIDATION_ERROR', `El campo ${field} no es válido`);
  }

  return value;
}

function sourceRefsValue(value) {
  if (value === undefined || value === null) {
    return [];
  }

  if (!Array.isArray(value)) {
    fail(422, 'VALIDATION_ERROR', 'Las fuentes de respaldo deben ser una lista');
  }

  if (value.length > MAX_SOURCE_REFS) {
    fail(
      422,
      'VALIDATION_ERROR',
      `El reporte admite hasta ${MAX_SOURCE_REFS} fuentes de respaldo`,
    );
  }

  return value.map((item, index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      fail(
        422,
        'VALIDATION_ERROR',
        `La fuente de respaldo ${index + 1} no es válida`,
      );
    }

    return {
      title: textValue(item.title, `sourceRefs[${index}].title`, 200, {
        required: true,
      }),
      url: urlValue(item.url, `sourceRefs[${index}].url`),
      author: textValue(item.author, `sourceRefs[${index}].author`, 120),
      publisher: textValue(
        item.publisher,
        `sourceRefs[${index}].publisher`,
        120,
      ),
    };
  });
}

function publicReport(document) {
  const result = document.toJSON();
  const location = document.locationId;
  const author = document.authorId;
  const reviewer = document.reviewerId;
  const proposal = document.contentProposalId;

  result.locationId = idOf(location);
  result.authorId = idOf(author);
  result.reviewerId = idOf(reviewer);
  result.contentProposalId = idOf(proposal);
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
  result.contentProposal =
    proposal && typeof proposal === 'object' && proposal.status
      ? {
          id: idOf(proposal),
          status: proposal.status,
          changeSummary: proposal.changeSummary ?? '',
        }
      : null;

  return result;
}

function reportQuery(id) {
  return HistoricalReport.findById(id)
    .populate('locationId', 'title slug')
    .populate('authorId', 'name surname')
    .populate('reviewerId', 'name surname')
    .populate('contentProposalId', 'status changeSummary');
}

async function loadReport(id) {
  if (!mongoose.isValidObjectId(id)) {
    fail(404, 'NOT_FOUND', 'No se encontró el reporte histórico-documental');
  }

  const report = await reportQuery(id);

  if (!report) {
    fail(404, 'NOT_FOUND', 'No se encontró el reporte histórico-documental');
  }

  return report;
}

function canReadReport(report, actor) {
  return (
    idOf(report.authorId) === String(actor._id) ||
    hasCapability(actor, 'historical.report.review')
  );
}

async function writeAudit({
  actor,
  report,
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
    entityType: 'HistoricalReport',
    entityId: report._id,
    summary,
    metadata: {
      locationId: idOf(report.locationId),
      category: report.category,
      status: report.status,
      version: report.version,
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
      '[FalconSync] No se pudo registrar la auditoría del reporte histórico-documental:',
      error.message,
    );
  }
}

export async function listHistoricalReports(actor, query = {}) {
  const page = parsePositiveInteger(query.page, 1);
  const limit = Math.min(
    parsePositiveInteger(query.limit, DEFAULT_PAGE_SIZE),
    MAX_PAGE_SIZE,
  );
  const scope = query.scope === 'review' ? 'review' : 'mine';
  const filter = {};

  if (scope === 'review') {
    if (!hasCapability(actor, 'historical.report.review')) {
      fail(
        403,
        'FORBIDDEN',
        'No tienes permiso para revisar reportes histórico-documentales',
      );
    }

    filter.authorId = { $ne: actor._id };
    filter.$or = [{ status: 'open' }, { reviewerId: actor._id }];
  } else {
    filter.authorId = actor._id;
  }

  if (query.status !== undefined && query.status !== '') {
    if (!HISTORICAL_REPORT_STATUSES.includes(query.status)) {
      fail(422, 'VALIDATION_ERROR', 'El estado del reporte no es válido');
    }

    filter.status = query.status;
  }

  if (query.category !== undefined && query.category !== '') {
    if (!HISTORICAL_REPORT_CATEGORIES.includes(query.category)) {
      fail(422, 'VALIDATION_ERROR', 'La categoría del reporte no es válida');
    }

    filter.category = query.category;
  }

  if (query.priority !== undefined && query.priority !== '') {
    if (!HISTORICAL_REPORT_PRIORITIES.includes(query.priority)) {
      fail(422, 'VALIDATION_ERROR', 'La prioridad del reporte no es válida');
    }

    filter.priority = query.priority;
  }

  if (query.locationId !== undefined && query.locationId !== '') {
    if (!mongoose.isValidObjectId(query.locationId)) {
      fail(422, 'VALIDATION_ERROR', 'El lugar del reporte no es válido');
    }

    filter.locationId = query.locationId;
  }

  const [documents, total] = await Promise.all([
    HistoricalReport.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('locationId', 'title slug')
      .populate('authorId', 'name surname')
      .populate('reviewerId', 'name surname')
      .populate('contentProposalId', 'status changeSummary'),
    HistoricalReport.countDocuments(filter),
  ]);

  return {
    data: documents.map(publicReport),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      scope,
    },
  };
}

export async function getHistoricalReport(id, actor) {
  const report = await loadReport(id);

  if (!canReadReport(report, actor)) {
    fail(403, 'FORBIDDEN', 'No tienes acceso a este reporte histórico-documental');
  }

  return publicReport(report);
}

export async function createHistoricalReport(input, actor, context = {}) {
  if (!input?.locationId || !mongoose.isValidObjectId(input.locationId)) {
    fail(422, 'VALIDATION_ERROR', 'Debes seleccionar un punto de interés válido');
  }

  const location = await Location.findOne({
    _id: input.locationId,
    deletedAt: null,
  }).select('title slug status');

  if (!location) {
    fail(404, 'NOT_FOUND', 'No se encontró el punto de interés');
  }

  if (location.status !== 'published') {
    fail(
      409,
      'LOCATION_NOT_PUBLISHED',
      'Solo se reportan incidencias sobre fichas publicadas',
    );
  }

  const category = enumValue(
    input.category,
    'category',
    HISTORICAL_REPORT_CATEGORIES,
  );

  if (!category) {
    fail(422, 'VALIDATION_ERROR', 'El campo category es obligatorio');
  }

  const report = await HistoricalReport.create({
    locationId: location._id,
    authorId: actor._id,
    category,
    title: textValue(input.title, 'title', 120, { required: true, min: 5 }),
    description: textValue(input.description, 'description', 2000, {
      required: true,
      min: 20,
    }),
    priority: enumValue(
      input.priority,
      'priority',
      HISTORICAL_REPORT_PRIORITIES,
      'normal',
    ),
    sourceRefs: sourceRefsValue(input.sourceRefs),
  });

  await writeAudit({
    actor,
    report,
    action: 'historical_report.created',
    summary: `Reporte histórico-documental para ${location.title}`,
    changedFields: ['category', 'title', 'description', 'priority', 'sourceRefs'],
    context,
  });

  const detail = await getHistoricalReport(report._id, actor);
  notifyHistoricalReportCreatedSafely(detail, actor._id);
  return detail;
}

export async function updateHistoricalReport(
  id,
  input,
  actor,
  expectedVersion,
  context = {},
) {
  requireVersion(expectedVersion);

  if (!mongoose.isValidObjectId(id)) {
    fail(404, 'NOT_FOUND', 'No se encontró el reporte histórico-documental');
  }

  const report = await HistoricalReport.findById(id);

  if (!report) {
    fail(404, 'NOT_FOUND', 'No se encontró el reporte histórico-documental');
  }

  if (idOf(report.authorId) !== String(actor._id)) {
    fail(403, 'FORBIDDEN', 'Solo el autor puede editar su reporte');
  }

  if (!['open', 'rejected'].includes(report.status)) {
    fail(
      409,
      'HISTORICAL_REPORT_NOT_EDITABLE',
      'Solo se edita un reporte abierto o rechazado',
    );
  }

  if (report.version !== expectedVersion) {
    fail(409, 'VERSION_CONFLICT', 'El reporte cambió; vuelve a cargarlo');
  }

  const updates = {};

  if (input.category !== undefined) {
    const category = enumValue(
      input.category,
      'category',
      HISTORICAL_REPORT_CATEGORIES,
    );

    if (!category) {
      fail(422, 'VALIDATION_ERROR', 'El campo category es obligatorio');
    }

    updates.category = category;
  }

  if (input.title !== undefined) {
    updates.title = textValue(input.title, 'title', 120, {
      required: true,
      min: 5,
    });
  }

  if (input.description !== undefined) {
    updates.description = textValue(input.description, 'description', 2000, {
      required: true,
      min: 20,
    });
  }

  if (input.priority !== undefined) {
    const priority = enumValue(
      input.priority,
      'priority',
      HISTORICAL_REPORT_PRIORITIES,
    );

    if (!priority) {
      fail(422, 'VALIDATION_ERROR', 'El campo priority es obligatorio');
    }

    updates.priority = priority;
  }

  if (input.sourceRefs !== undefined) {
    updates.sourceRefs = sourceRefsValue(input.sourceRefs);
  }

  const changedFields = Object.keys(updates).filter(
    (field) => JSON.stringify(updates[field]) !== JSON.stringify(report[field]),
  );

  if (changedFields.length === 0 && report.status !== 'rejected') {
    fail(
      409,
      'NO_HISTORICAL_REPORT_CHANGES',
      'El reporte no introduce cambios respecto de la versión actual',
    );
  }

  const reopened = report.status === 'rejected';

  for (const field of changedFields) {
    report[field] = updates[field];
  }

  if (reopened) {
    report.status = 'open';
    report.reviewerId = null;
    report.reviewComment = '';
    report.reviewedAt = null;
  }

  report.version += 1;
  await report.save();

  await writeAudit({
    actor,
    report,
    action: reopened ? 'historical_report.reopened' : 'historical_report.updated',
    summary: reopened
      ? 'Reporte histórico-documental reabierto por su autor'
      : 'Reporte histórico-documental actualizado',
    changedFields,
    context,
  });

  const detail = await getHistoricalReport(report._id, actor);

  if (reopened) {
    notifyHistoricalReportCreatedSafely(detail, actor._id);
  }

  return detail;
}

export async function reviewHistoricalReport(
  id,
  input,
  actor,
  expectedVersion,
  context = {},
) {
  requireVersion(expectedVersion);

  if (!hasCapability(actor, 'historical.report.review')) {
    fail(
      403,
      'FORBIDDEN',
      'No tienes permiso para revisar reportes histórico-documentales',
    );
  }

  if (!mongoose.isValidObjectId(id)) {
    fail(404, 'NOT_FOUND', 'No se encontró el reporte histórico-documental');
  }

  const report = await HistoricalReport.findById(id);

  if (!report) {
    fail(404, 'NOT_FOUND', 'No se encontró el reporte histórico-documental');
  }

  if (idOf(report.authorId) === String(actor._id)) {
    fail(
      403,
      'SELF_REVIEW_FORBIDDEN',
      'No puedes revisar tu propio reporte histórico-documental',
    );
  }

  if (report.status !== 'open') {
    fail(
      409,
      'HISTORICAL_REPORT_NOT_REVIEWABLE',
      'Solo se revisa un reporte abierto',
    );
  }

  if (report.version !== expectedVersion) {
    fail(409, 'VERSION_CONFLICT', 'El reporte cambió; vuelve a cargarlo');
  }

  if (!['accept', 'reject'].includes(input?.decision)) {
    fail(422, 'VALIDATION_ERROR', 'La decisión debe ser accept o reject');
  }

  const comment = textValue(input.comment, 'comment', 1000);

  if (input.decision === 'reject' && comment.length < 10) {
    fail(
      422,
      'VALIDATION_ERROR',
      'Explica en al menos 10 caracteres por qué rechazas el reporte',
    );
  }

  report.status = input.decision === 'accept' ? 'accepted' : 'rejected';
  report.reviewerId = actor._id;
  report.reviewedAt = new Date();
  report.reviewComment = comment;
  report.version += 1;
  await report.save();

  await writeAudit({
    actor,
    report,
    action:
      report.status === 'accepted'
        ? 'historical_report.accepted'
        : 'historical_report.rejected',
    summary:
      report.status === 'accepted'
        ? 'Reporte histórico-documental aceptado'
        : 'Reporte histórico-documental rechazado',
    changedFields: ['status', 'reviewComment'],
    context,
  });

  const detail = await getHistoricalReport(report._id, actor);
  notifyHistoricalReportReviewedSafely(detail, actor._id);
  return detail;
}

/**
 * Vincula un reporte aceptado a una propuesta editorial. Se valida que el
 * reporte siga aceptado, que el destino coincida y que el actor sea su autor o
 * un historiador con capacidad de revisión.
 */
export async function linkHistoricalReportToProposal(
  reportId,
  locationId,
  actor,
) {
  if (!mongoose.isValidObjectId(reportId)) {
    fail(404, 'NOT_FOUND', 'No se encontró el reporte histórico-documental');
  }

  const report = await HistoricalReport.findById(reportId);

  if (!report) {
    fail(404, 'NOT_FOUND', 'No se encontró el reporte histórico-documental');
  }

  if (report.status !== 'accepted') {
    fail(
      409,
      'HISTORICAL_REPORT_NOT_LINKABLE',
      'Solo se vincula una propuesta a un reporte aceptado',
    );
  }

  if (idOf(report.locationId) !== idOf(locationId)) {
    fail(
      409,
      'HISTORICAL_REPORT_LOCATION_MISMATCH',
      'La propuesta debe tratar sobre el mismo punto de interés del reporte',
    );
  }

  if (
    idOf(report.authorId) !== String(actor._id) &&
    !hasCapability(actor, 'historical.report.review')
  ) {
    fail(403, 'FORBIDDEN', 'No tienes acceso a este reporte histórico-documental');
  }

  return report;
}

/**
 * Guarda el vínculo inverso para que el reporte muestre la propuesta creada.
 * Es best-effort: la resolución definitiva ocurre al aprobar la propuesta.
 */
export async function attachProposalToHistoricalReport(reportId, proposalId) {
  if (!reportId || !proposalId) {
    return;
  }

  try {
    await HistoricalReport.updateOne(
      { _id: reportId, status: 'accepted' },
      { $set: { contentProposalId: proposalId } },
    );
  } catch (error) {
    console.error(
      '[FalconSync] No se pudo enlazar la propuesta con el reporte histórico-documental:',
      error.message,
    );
  }
}

/**
 * Resuelve el reporte dentro de la misma transacción que aprueba la propuesta
 * editorial. Si el reporte no está aceptado o el destino no coincide, la
 * aprobación se aborta y no se aplica ningún cambio.
 */
export async function resolveHistoricalReportForProposal(
  proposal,
  actor,
  session,
  context = {},
) {
  if (!proposal.historicalReportId) {
    return null;
  }

  const report = await HistoricalReport.findById(
    proposal.historicalReportId,
  ).session(session);

  if (!report) {
    fail(
      409,
      'HISTORICAL_REPORT_NOT_FOUND',
      'La propuesta referencia un reporte histórico-documental que ya no existe',
    );
  }

  if (report.status !== 'accepted') {
    fail(
      409,
      'HISTORICAL_REPORT_NOT_RESOLVABLE',
      'Solo se resuelve un reporte histórico-documental aceptado',
    );
  }

  if (idOf(report.locationId) !== idOf(proposal.locationId)) {
    fail(
      409,
      'HISTORICAL_REPORT_LOCATION_MISMATCH',
      'La propuesta no coincide con el punto de interés del reporte',
    );
  }

  report.status = 'resolved';
  report.resolvedAt = new Date();
  report.resolvedBy = actor._id;
  report.contentProposalId = proposal._id;
  report.version += 1;
  await report.save({ session });

  await writeAudit({
    actor,
    report,
    action: 'historical_report.resolved',
    summary: 'Reporte histórico-documental resuelto por propuesta editorial aprobada',
    changedFields: ['status', 'contentProposalId'],
    context,
    session,
    required: true,
  });

  return report;
}
