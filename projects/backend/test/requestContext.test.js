import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import express from 'express';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET =
  'test-access-secret-with-more-than-32-characters';
process.env.JWT_REFRESH_SECRET =
  'test-refresh-secret-with-more-than-32-characters';

const { createRequestContext } = await import(
  '../middlewares/requestContext.js'
);

async function flush() {
  await new Promise((resolve) => setImmediate(resolve));
}

describe('Contexto de petición', () => {
  it('propaga un identificador válido y registra JSON sin datos sensibles', async () => {
    const lines = [];
    const app = express();
    app.use(
      createRequestContext({
        enabled: true,
        logger: (line) => lines.push(line),
      }),
    );
    app.get('/recurso', (_request, response) => response.json({ ok: true }));

    const response = await request(app)
      .get('/recurso?token=secreto')
      .set('X-Request-Id', 'req-12345678');

    await flush();

    assert.equal(response.status, 200);
    assert.equal(response.headers['x-request-id'], 'req-12345678');
    assert.equal(response.headers['x-correlation-id'], 'req-12345678');
    assert.equal(lines.length, 1);

    const entry = JSON.parse(lines[0]);
    assert.equal(entry.type, 'http_request');
    assert.equal(entry.requestId, 'req-12345678');
    assert.equal(entry.method, 'GET');
    assert.equal(entry.path, '/recurso');
    assert.equal(entry.status, 200);
    assert.equal(typeof entry.durationMs, 'number');
    assert.equal(JSON.stringify(entry).includes('secreto'), false);
  });

  it('genera un identificador nuevo cuando el entrante no es válido', async () => {
    const app = express();
    app.use(createRequestContext({ enabled: false }));
    app.get('/recurso', (_request, response) => response.json({ ok: true }));

    const response = await request(app)
      .get('/recurso')
      .set('X-Request-Id', 'x');

    assert.equal(response.status, 200);
    assert.match(response.headers['x-request-id'], /^[0-9a-f-]{36}$/u);
    assert.notEqual(response.headers['x-request-id'], 'x');
  });
});
