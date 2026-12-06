import { randomUUID } from 'node:crypto';
import {
  createHistoricalReport,
  getHistoricalReport,
  listHistoricalReports,
  reviewHistoricalReport,
  updateHistoricalReport,
} from '../../microservices/historicalReportService.js';
import { HttpError } from '../../helpers/HttpError.js';

function correlationId(request) {
  const supplied = request.get('x-correlation-id');
  return supplied && /^[A-Za-z0-9._:-]{1,100}$/.test(supplied)
    ? supplied
    : randomUUID();
}

function requireVersion(request) {
  const header = request.get('if-match');

  if (typeof header !== 'string') {
    throw new HttpError(
      428,
      'VERSION_REQUIRED',
      'Debes enviar la versión actual en la cabecera If-Match',
    );
  }

  const match = header.trim().match(/^"?(\d+)"?$/u);

  if (!match) {
    throw new HttpError(
      428,
      'VERSION_REQUIRED',
      'Debes enviar la versión actual en la cabecera If-Match',
    );
  }

  return Number(match[1]);
}

function setVersion(response, resource) {
  response.set('ETag', `"${resource.version}"`);
}

function pick(value, fields) {
  const result = {};

  for (const field of fields) {
    if (value?.[field] !== undefined) {
      result[field] = value[field];
    }
  }

  return result;
}

function context(request) {
  return {
    correlationId: correlationId(request),
    ip: request.ip,
    userAgent: request.get('user-agent') ?? '',
  };
}

export async function listHistoricalReportsController(request, response) {
  response.json(await listHistoricalReports(request.user, request.query));
}

export async function getHistoricalReportController(request, response) {
  const report = await getHistoricalReport(request.params.id, request.user);
  setVersion(response, report);
  response.json({ data: report });
}

export async function createHistoricalReportController(request, response) {
  const report = await createHistoricalReport(
    pick(request.body, [
      'locationId',
      'category',
      'title',
      'description',
      'priority',
      'sourceRefs',
    ]),
    request.user,
    context(request),
  );
  setVersion(response, report);
  response.status(201).json({ data: report });
}

export async function updateHistoricalReportController(request, response) {
  const report = await updateHistoricalReport(
    request.params.id,
    pick(request.body, [
      'category',
      'title',
      'description',
      'priority',
      'sourceRefs',
    ]),
    request.user,
    requireVersion(request),
    context(request),
  );
  setVersion(response, report);
  response.json({ data: report });
}

export async function reviewHistoricalReportController(request, response) {
  const report = await reviewHistoricalReport(
    request.params.id,
    pick(request.body, ['decision', 'comment']),
    request.user,
    requireVersion(request),
    context(request),
  );
  setVersion(response, report);
  response.json({ data: report });
}
