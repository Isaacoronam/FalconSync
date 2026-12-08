import rateLimit from 'express-rate-limit';
import { config } from '../helpers/env.js';

export function createLimiter({
  windowMs,
  limit,
  message,
  skip,
  skipSuccessfulRequests = false,
  keyGenerator,
}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: skip ?? (() => config.nodeEnv === 'test'),
    skipSuccessfulRequests,
    ...(keyGenerator ? { keyGenerator } : {}),
    handler: (request, response) => {
      const retryAfterSeconds = Math.max(1, Math.ceil(windowMs / 1000));

      if (config.nodeEnv !== 'test') {
        console.warn(
          JSON.stringify({
            timestamp: new Date().toISOString(),
            level: 'warn',
            type: 'security_event',
            event: 'rate_limited',
            requestId: request.id ?? null,
            method: request.method,
            path: (request.originalUrl ?? request.url ?? '').split('?')[0],
            status: 429,
          }),
        );
      }

      response.set('Retry-After', String(retryAfterSeconds));
      response.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message,
          retryAfterSeconds,
        },
      });
    },
  });
}

export const globalLimiter = createLimiter({
  windowMs: 60 * 1000,
  limit: 300,
  message: 'Demasiadas solicitudes. Espera un momento.',
  skip: (request) =>
    config.nodeEnv === 'test' || request.method === 'OPTIONS',
});

export const registerLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  message: 'Demasiados registros desde esta dirección. Intenta más tarde.',
});

export const loginLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: 'Demasiados intentos de acceso. Espera 15 minutos.',
  skipSuccessfulRequests: true,
});

export const refreshLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  message: 'Demasiadas renovaciones de sesión. Espera unos minutos.',
});

export const passwordLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: 'Demasiados cambios de contraseña. Espera 15 minutos.',
});

export const accountDeletionLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  message: 'Demasiados intentos de eliminación. Espera una hora.',
});

export const verifyEmailLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: 'Demasiados intentos de verificación. Espera 15 minutos.',
});

export const resendVerificationLimiter = createLimiter({
  windowMs: config.legal.resendWindowMinutes * 60 * 1000,
  limit: config.legal.resendLimit,
  message: 'Demasiados reenvíos de verificación. Intenta más tarde.',
});

export const consentLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: 'Demasiados intentos de consentimiento. Espera 15 minutos.',
});

export const checkInLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  message: 'Demasiados intentos de check-in. Espera 15 minutos.',
  // El límite se aplica por usuario autenticado: un grupo en el mismo WiFi
  // no debe consumir el cupo de los demás visitantes.
  keyGenerator: (request) => request.user._id.toString(),
});

export const reportLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  message: 'Has enviado demasiados reportes. Intenta más tarde.',
});

export const assistantLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  message: 'Has realizado demasiadas consultas al asistente. Intenta más tarde.',
});

export const uploadLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  message: 'Demasiadas cargas de imágenes. Espera unos minutos.',
});

export const channelLinkLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  message: 'Demasiados intentos de vinculación. Espera una hora.',
});
