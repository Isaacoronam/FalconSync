export const DATABASE_UNAVAILABLE_CODE = "DATABASE_UNAVAILABLE";
export const DATABASE_UNAVAILABLE_MESSAGE =
  "La base de datos no está disponible. Inténtalo de nuevo en unos segundos.";

export function sendDatabaseUnavailable(response, requestId = null) {
  response.set("Retry-After", "5");

  return response.status(503).json({
    error: {
      code: DATABASE_UNAVAILABLE_CODE,
      message: DATABASE_UNAVAILABLE_MESSAGE,
      ...(requestId ? { requestId } : {}),
    },
  });
}
