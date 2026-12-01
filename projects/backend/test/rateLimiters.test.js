import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import express from 'express';
import request from 'supertest';

process.env.NODE_ENV = 'test';

const { createLimiter } = await import('../middlewares/rateLimiters.js');

describe('Limitador HTTP', () => {
  it('devuelve 429, Retry-After y un código estable al superar el umbral', async () => {
    const app = express();

    app.get(
      '/recurso',
      createLimiter({
        windowMs: 60_000,
        limit: 2,
        message: 'Demasiadas solicitudes.',
        skip: () => false,
      }),
      (_request, response) => response.json({ ok: true }),
    );

    assert.equal((await request(app).get('/recurso')).status, 200);
    assert.equal((await request(app).get('/recurso')).status, 200);

    const blocked = await request(app).get('/recurso');

    assert.equal(blocked.status, 429);
    assert.equal(blocked.body.error.code, 'RATE_LIMITED');
    assert.equal(blocked.body.error.retryAfterSeconds, 60);
    assert.equal(blocked.headers['retry-after'], '60');
  });
});
