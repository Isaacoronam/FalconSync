import assert from "node:assert/strict";
import { describe, it } from "node:test";
import express from "express";
import request from "supertest";

process.env.NODE_ENV = "test";
process.env.MONGODB_URI =
  process.env.MONGODB_URI_TEST ??
  "mongodb://127.0.0.1:27018/falconsync_database_errors_test?replicaSet=falconsyncTest";

const { errorHandler } = await import("../middlewares/errorHandler.js");
const { isDatabaseUnavailableError } = await import("../databases/db.js");

function appWith(errorFactory) {
  const app = express();

  app.get("/boom", () => {
    throw errorFactory();
  });
  app.use(errorHandler);

  return app;
}

describe("Errores de base de datos", () => {
  it("clasifica los errores de selección de servidor y conexión", () => {
    const selectionError = new Error("connect ECONNREFUSED 127.0.0.1:27018");
    selectionError.name = "MongoServerSelectionError";

    assert.equal(isDatabaseUnavailableError(selectionError), true);
    assert.equal(
      isDatabaseUnavailableError(new Error("fallo no relacionado")),
      false,
    );
  });

  it("responde 503 DATABASE_UNAVAILABLE en lugar de 500", async () => {
    const app = appWith(() => {
      const error = new Error("connect ECONNREFUSED 127.0.0.1:27018");
      error.name = "MongoServerSelectionError";
      return error;
    });

    const response = await request(app).get("/boom");

    assert.equal(response.status, 503);
    assert.equal(response.body.error.code, "DATABASE_UNAVAILABLE");
    assert.equal(response.headers["retry-after"], "5");
  });

  it("conserva el 500 para errores no relacionados con la base", async () => {
    const app = appWith(() => new Error("fallo inesperado"));

    const response = await request(app).get("/boom");

    assert.equal(response.status, 500);
    assert.equal(response.body.error.code, "INTERNAL_ERROR");
  });
});
