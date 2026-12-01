import { config } from '../helpers/env.js';
import { HttpError } from '../helpers/HttpError.js';

/**
 * Refuerza la protección CSRF de los endpoints que usan la cookie de
 * renovación. SameSite=Strict ya bloquea el envío entre sitios; además se
 * valida el origen cuando el navegador lo envía.
 */
export function requireTrustedOrigin(request, _response, next) {
  const origin = request.get('origin');

  if (!origin || config.corsOrigins.includes(origin)) {
    return next();
  }

  if (config.nodeEnv !== 'test') {
    console.warn(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        level: 'warn',
        type: 'security_event',
        event: 'untrusted_origin',
        requestId: request.id ?? null,
        method: request.method,
        path: (request.originalUrl ?? request.url ?? '').split('?')[0],
        origin: origin.slice(0, 200),
        status: 403,
      }),
    );
  }

  next(
    new HttpError(
      403,
      'UNTRUSTED_ORIGIN',
      'El origen de la solicitud no está autorizado',
    ),
  );
}
