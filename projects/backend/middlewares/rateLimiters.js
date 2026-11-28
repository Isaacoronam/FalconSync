import rateLimit from 'express-rate-limit';
import { config } from '../helpers/env.js';

function createLimiter({ windowMs, limit, message }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => config.nodeEnv === 'test',
    handler: (_request, response) => {
      response.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message,
        },
      });
    },
  });
}

export const registerLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  message: 'Demasiados registros desde esta dirección. Intenta más tarde.',
});

export const loginLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: 'Demasiados intentos de acceso. Espera 15 minutos.',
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
