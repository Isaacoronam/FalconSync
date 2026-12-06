import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import request from "supertest";

process.env.NODE_ENV = "test";
process.env.MONGODB_URI =
  process.env.MONGODB_URI_TEST ??
  "mongodb://127.0.0.1:27018/falconsync_health_test?replicaSet=falconsyncTest";

const { default: app } = await import("../index.js");
const { connectDB, disconnectDB, isDatabaseReady } =
  await import("../databases/db.js");

describe("Salud de la API", () => {
  before(async () => {
    await connectDB();
  });

  after(async () => {
    await disconnectDB();
  });

  it("responde 200 y ok cuando MongoDB está conectado", async () => {
    const response = await request(app).get("/api/health");

    assert.equal(response.status, 200);
    assert.equal(response.body.status, "ok");
    assert.equal(response.body.database, "connected");
  });

  it("responde 503 y degraded cuando MongoDB no está disponible", async () => {
    await disconnectDB();
    assert.equal(isDatabaseReady(), false);

    const response = await request(app).get("/api/health");

    assert.equal(response.status, 503);
    assert.equal(response.body.status, "degraded");
    assert.equal(response.body.database, "disconnected");
    assert.equal(response.headers["retry-after"], "5");
  });

  it("responde 503 DATABASE_UNAVAILABLE en una ruta que consulta la base", async () => {
    const response = await request(app).get("/api/locations");

    assert.equal(response.status, 503);
    assert.equal(response.body.error.code, "DATABASE_UNAVAILABLE");
    assert.equal(response.headers["retry-after"], "5");
  });
});
