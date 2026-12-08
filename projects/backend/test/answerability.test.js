import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  assessCoverage,
  aspectsInText,
  decisionFor,
  detectRequestedAspects,
} from '../microservices/answerability.js';
import {
  entityMentionIndex,
  entityMentions,
  getEntity,
  isChoirQuestion,
  isDomainQuestion,
  primaryEntity,
  resolveEntities,
} from '../microservices/entityRegistry.js';

describe('Capa de decisión del asistente', () => {
  it('resuelve «Casa de los Arcaya» como alias de una sola entidad', () => {
    const resolved = resolveEntities('¿A quién le pertenecía la Casa de los Arcaya?');

    assert.equal(resolved[0].entity.id, 'casa-balcon-de-los-arcaya');
    assert.equal(
      getEntity('casa-balcon-de-los-arcaya').poiSlug,
      'casa-balcon-de-los-arcaya',
    );
    assert.equal(
      resolved.filter(({ entity }) => entity.poiSlug === 'casa-balcon-de-los-arcaya')
        .length,
      1,
    );
  });

  it('distingue a Juan Crisóstomo Falcón del estado Falcón', () => {
    const person = primaryEntity(resolveEntities('¿Quién fue Falcón?'));
    const state = primaryEntity(resolveEntities('¿Qué es el estado Falcón?'));

    assert.equal(person.id, 'juan-crisostomo-falcon');
    assert.equal(state.id, 'estado-falcon');
  });

  it('no confunde a Juan de Ampíes con la calle Ampíes ni a Coro con un coro', () => {
    const ampies = primaryEntity(resolveEntities('¿Quién fue Juan de Ampíes?'));

    assert.equal(ampies.id, 'juan-de-ampies');
    assert.equal(isChoirQuestion('¿Qué es un coro musical?'), true);
    assert.equal(isChoirQuestion('¿Qué es Coro?'), false);
  });

  it('declara fuera de alcance una pregunta sin señales de la guía', () => {
    assert.equal(isDomainQuestion('que es un pato?'), false);
    assert.equal(isDomainQuestion('¿Quién ganó el mundial?'), false);
    assert.equal(isDomainQuestion('¿Qué es Coro?'), true);
    assert.equal(isDomainQuestion('¿Cómo se construye un muro de tapial?'), true);
  });

  it('exige que el lugar abra la frase cuando la pregunta es un hecho de la ciudad', () => {
    const coro = getEntity('coro-ciudad');
    const subject = entityMentionIndex(coro, 'Coro es una ciudad venezolana.');
    const mention = entityMentionIndex(
      coro,
      'El Museo Diocesano de Coro Lucas Guillermo Castillo fue fundado en 1946.',
    );

    assert.ok(subject >= 0 && subject <= 20);
    assert.ok(mention > 20);
    assert.equal(
      entityMentions(getEntity('juan-crisostomo-falcon'), 'Falcón es un estado'),
      false,
    );
  });

  it('clasifica el aspecto que pide la pregunta', () => {
    assert.ok(
      detectRequestedAspects('¿A quién le pertenecía la Casa de los Arcaya?').includes(
        'ownership',
      ),
    );
    assert.ok(
      detectRequestedAspects('¿Quién construyó la Casa Balcón?').includes('authorship'),
    );
    assert.ok(detectRequestedAspects('¿Quién fundó Coro?').includes('founding'));
    assert.ok(
      detectRequestedAspects('¿Qué datos curiosos tiene la casa?').includes('curiosity'),
    );
    assert.ok(detectRequestedAspects('¿Quién fue Juan de Ampíes?').includes('biography'));
    // «Quién es el dueño» pregunta por la propiedad, no por la biografía.
    assert.ok(
      !detectRequestedAspects('¿Quién es el dueño de la Casa Balcón?').includes(
        'biography',
      ),
    );
  });

  it('reconoce la evidencia que cubre propiedad, biografía y arquitectura', () => {
    assert.ok(
      aspectsInText(
        'El Balcón de los Arcaya se estima construido en 1725; la familia Arcaya lo posee desde mediados del siglo XIX.',
      ).has('ownership'),
    );
    assert.ok(aspectsInText('Alí Primera nació en Coro en 1941.').has('biography'));
    assert.ok(
      aspectsInText('La casa conserva un balcón corrido de madera y muros de bahareque.').has(
        'architecture',
      ),
    );
  });

  it('decide parcial cuando la evidencia no cubre la biografía pedida', () => {
    const coverage = assessCoverage(['biography'], ['fundó Coro el 26 de julio de 1527']);

    assert.deepEqual(coverage.covered, []);
    assert.deepEqual(coverage.missing, ['biography']);
    assert.equal(decisionFor({ coverage, hasEvidence: true }), 'partial');
  });

  it('decide respuesta cuando el aspecto pedido está cubierto', () => {
    const coverage = assessCoverage(
      ['ownership'],
      ['la familia Arcaya lo posee desde mediados del siglo XIX'],
    );

    assert.deepEqual(coverage.covered, ['ownership']);
    assert.deepEqual(coverage.missing, []);
    assert.equal(decisionFor({ coverage, hasEvidence: true }), 'answer');
  });

  it('no declara aspectos faltantes en una consulta abierta', () => {
    const coverage = assessCoverage([], ['La ciudad de Coro conserva su casco colonial.']);

    assert.deepEqual(coverage.requested, []);
    assert.equal(decisionFor({ coverage, hasEvidence: true }), 'answer');
  });
});
