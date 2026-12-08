import { randomUUID } from 'node:crypto';
import {
  createContentProposal,
  getContentProposal,
  getContentTarget,
  listContentProposals,
  listContentTargets,
  reviewContentProposal,
  submitContentProposal,
  updateContentProposal,
} from '../../microservices/contentService.js';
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

export async function listContentController(request, response) {
  const result = await listContentProposals(request.user, request.query);
  response.json(result);
}

export async function listContentTargetsController(request, response) {
  response.json({ data: await listContentTargets(request.query) });
}

export async function getContentTargetController(request, response) {
  response.json({ data: await getContentTarget(request.params.id) });
}

export async function getContentController(request, response) {
  const proposal = await getContentProposal(request.params.id, request.user);
  setVersion(response, proposal);
  response.json({ data: proposal });
}

export async function createContentController(request, response) {
  const proposal = await createContentProposal(
    pick(request.body, [
      'locationId',
      'historicalReportId',
      'proposed',
      'changeSummary',
    ]),
    request.user,
    context(request),
  );
  setVersion(response, proposal);
  response.status(201).json({ data: proposal });
}

export async function updateContentController(request, response) {
  const proposal = await updateContentProposal(
    request.params.id,
    pick(request.body, ['proposed', 'changeSummary']),
    request.user,
    requireVersion(request),
    context(request),
  );
  setVersion(response, proposal);
  response.json({ data: proposal });
}

export async function submitContentController(request, response) {
  const proposal = await submitContentProposal(
    request.params.id,
    request.user,
    requireVersion(request),
    context(request),
  );
  setVersion(response, proposal);
  response.json({ data: proposal });
}

export async function reviewContentController(request, response) {
  const proposal = await reviewContentProposal(
    request.params.id,
    pick(request.body, ['decision', 'comment']),
    request.user,
    requireVersion(request),
    context(request),
  );
  setVersion(response, proposal);
  response.json({ data: proposal });
}
