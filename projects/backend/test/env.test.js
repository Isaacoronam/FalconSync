import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

process.env.NODE_ENV = 'test';

const { isPlaceholderSecret } = await import('../helpers/env.js');

describe('Detección de secretos de ejemplo', () => {
  it('rechaza los valores de .env.example y los vacíos', () => {
    assert.equal(
      isPlaceholderSecret(
        'genera-un-secreto-de-acceso-de-al-menos-32-caracteres',
      ),
      true,
    );
    assert.equal(
      isPlaceholderSecret(
        'genera-un-secreto-de-refresco-distinto-de-al-menos-32-caracteres',
      ),
      true,
    );
    assert.equal(
      isPlaceholderSecret(
        'cambia-esta-clave-de-al-menos-12-caracteres',
      ),
      true,
    );
    assert.equal(isPlaceholderSecret('change-me-please-change-me-please'), true);
    assert.equal(isPlaceholderSecret(''), true);
  });

  it('acepta valores aleatorios que no parecen de ejemplo', () => {
    assert.equal(
      isPlaceholderSecret(
        '9f4c2a7e1b8d3c6f0a5e2d7b4c9f1a8e6d3b0c5f2a7e4d1c8b9f6a3e0d5c2b7f',
      ),
      false,
    );
  });
});
