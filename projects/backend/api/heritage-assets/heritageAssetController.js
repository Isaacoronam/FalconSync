import { randomUUID } from 'node:crypto';
import {
  getHeritageAsset,
  listActiveHeritageAssets,
  listHeritageAssetVersions,
  updateHeritageAsset,
} from '../../microservices/heritageAssetService.js';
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

function setVersion(response, asset) {
  response.set('ETag', `"${asset.version}"`);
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

export async function listHeritageAssetsController(_request, response) {
  response.json({ data: await listActiveHeritageAssets() });
}

export async function getHeritageAssetController(request, response) {
  const asset = await getHeritageAsset(request.params.id);
  setVersion(response, asset);
  response.json({ data: asset });
}

export async function updateHeritageAssetController(request, response) {
  const asset = await updateHeritageAsset(
    request.params.id,
    pick(request.body, [
      'name',
      'type',
      'unescoStatus',
      'protectionLevel',
      'address',
      'description',
      'sourceRefs',
      'geometry',
      'changeReason',
    ]),
    request.user,
    requireVersion(request),
    context(request),
  );
  setVersion(response, asset);
  response.json({ data: asset });
}

export async function listHeritageAssetVersionsController(request, response) {
  response.json(await listHeritageAssetVersions(request.params.id));
}
