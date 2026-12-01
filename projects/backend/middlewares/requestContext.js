import { createHmac, randomUUID } from 'node:crypto';
import { config } from '../helpers/env.js';

const REQUEST_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{7,127}$/;

function writeLog(logger, payload) {
  const line = JSON.stringify(payload);

  if (typeof logger === 'function') {
    logger(line);
    return;
  }

  logger.log(line);
}

function hashIp(value) {
  if (!value) {
    return null;
  }

  return createHmac('sha256', config.auth.accessSecret)
    .update(String(value))
    .digest('hex')
    .slice(0, 16);
}

function requestPath(request) {
  return (request.originalUrl ?? request.url ?? '').split('?')[0];
}

/**
 * Asigna un identificador de correlación a cada petición y emite una línea
 * JSON al terminar. No registra cuerpo, query string, cookies ni tokens.
 */
export function createRequestContext({
  enabled = config.nodeEnv !== 'test',
  logger = console,
  now = () => new Date(),
  hrtime = () => process.hrtime.bigint(),
} = {}) {
  return (request, response, next) => {
    const incoming = request.get('x-correlation-id') ?? request.get('x-request-id');
    const requestId =
      typeof incoming === 'string' && REQUEST_ID_PATTERN.test(incoming)
        ? incoming
        : randomUUID();

    request.id = requestId;
    request.ipHash = hashIp(request.ip);
    response.set('X-Request-Id', requestId);
    response.set('X-Correlation-Id', requestId);

    const startedAt = hrtime();

    if (enabled && request.method !== 'OPTIONS') {
      response.on('finish', () => {
        const elapsedMs = Number(hrtime() - startedAt) / 1e6;
        const userId = request.user?._id?.toString() ?? null;

        writeLog(logger, {
          timestamp: now().toISOString(),
          level:
            response.statusCode >= 500
              ? 'error'
              : response.statusCode >= 400
                ? 'warn'
                : 'info',
          type: 'http_request',
          requestId,
          method: request.method,
          path: requestPath(request),
          status: response.statusCode,
          durationMs: Math.round(elapsedMs * 10) / 10,
          ipHash: request.ipHash,
          ...(userId ? { userId } : {}),
        });
      });
    }

    next();
  };
}

export const requestContext = createRequestContext;
