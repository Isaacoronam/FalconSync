import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

process.env.NODE_ENV = 'test';

const { lockSecondsForFailures } = await import(
  '../microservices/loginThrottleService.js'
);

describe('Bloqueo progresivo de login', () => {
  it('no bloquea antes del quinto fallo', () => {
    assert.equal(lockSecondsForFailures(0), 0);
    assert.equal(lockSecondsForFailures(4), 0);
    assert.equal(lockSecondsForFailures(4.5), 0);
  });

  it('escala el bloqueo desde 15 segundos hasta una hora', () => {
    assert.equal(lockSecondsForFailures(5), 15);
    assert.equal(lockSecondsForFailures(6), 30);
    assert.equal(lockSecondsForFailures(7), 60);
    assert.equal(lockSecondsForFailures(8), 120);
    assert.equal(lockSecondsForFailures(9), 300);
    assert.equal(lockSecondsForFailures(10), 900);
    assert.equal(lockSecondsForFailures(14), 900);
    assert.equal(lockSecondsForFailures(15), 3600);
    assert.equal(lockSecondsForFailures(50), 3600);
  });
});
