import { isDatabaseReady } from "../databases/db.js";
import { sendDatabaseUnavailable } from "../helpers/databaseUnavailable.js";

export function databaseGuard(request, response, next) {
  if (isDatabaseReady()) {
    return next();
  }

  return sendDatabaseUnavailable(response, request?.id ?? null);
}
