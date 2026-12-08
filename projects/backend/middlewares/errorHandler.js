import { HttpError } from '../helpers/HttpError.js';
import { isDatabaseUnavailableError } from '../databases/db.js';
import { sendDatabaseUnavailable } from '../helpers/databaseUnavailable.js';

function logHttpError(error, request, status) {
  // El error se registra con el identificador de correlación, pero sin volcar
  // el objeto completo: puede contener datos de la petición o de la base.
  console.error(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: 'error',
      type: 'http_error',
      requestId: request?.id ?? null,
      method: request?.method ?? null,
      path: (request?.originalUrl ?? request?.url ?? '').split('?')[0],
      status,
      errorName: error?.name ?? 'Error',
      errorCode: error?.code ?? null,
      errorMessage: error?.message ?? 'Error no controlado',
    }),
  );
}

export function notFoundHandler(_request, response) {
  response.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'Recurso no encontrado',
    },
  });
}

export function errorHandler(error, request, response, next) {
  if (response.headersSent) {
    return next(error);
  }

  if (error instanceof HttpError) {
    return response.status(error.statusCode).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
        ...(error.meta ? { meta: error.meta } : {}),
      },
    });
  }

  if (error.name === 'ValidationError') {
    return response.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Los datos enviados no son válidos',
        details: Object.values(error.errors).map((item) => item.message),
      },
    });
  }

  if (error.name === 'CastError') {
    return response.status(400).json({
      error: {
        code: 'INVALID_IDENTIFIER',
        message: 'El identificador enviado no es válido',
      },
    });
  }

  if (error.code === 11000) {
    return response.status(409).json({
      error: {
        code: 'DUPLICATE_KEY',
        message: 'Ya existe un registro con ese valor único',
      },
    });
  }

  if (error.name === 'MulterError') {
    const isTooLarge = error.code === 'LIMIT_FILE_SIZE';

    return response.status(isTooLarge ? 413 : 400).json({
      error: {
        code: isTooLarge ? 'IMAGE_TOO_LARGE' : 'INVALID_UPLOAD',
        message: isTooLarge
          ? 'La imagen supera el tamaño máximo permitido'
          : 'No se pudo procesar el archivo adjunto',
      },
    });
  }

  if (error.type === 'entity.parse.failed') {
    return response.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'El cuerpo de la solicitud no contiene JSON válido',
      },
    });
  }

  if (isDatabaseUnavailableError(error)) {
    const requestId = request?.id ?? null;

    logHttpError(error, request, 503);

    return sendDatabaseUnavailable(response, requestId);
  }

  const requestId = request?.id ?? null;

  logHttpError(error, request, 500);

  return response.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Error interno del servidor',
      ...(requestId ? { requestId } : {}),
    },
  });
}
