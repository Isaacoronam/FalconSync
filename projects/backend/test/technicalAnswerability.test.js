import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  assessTechnicalCoverage,
  detectTechnicalAspects,
  technicalAspectCoverageIds,
  technicalAspectsInText,
  technicalDecisionFor,
  technicalPartialNotice,
} from '../microservices/technicalAnswerability.js';

describe('Aspectos técnicos', () => {
  it('clasifica definición, técnica, humedad, ventajas y costos', () => {
    assert.deepEqual(detectTechnicalAspects('¿Qué es el adobe?'), ['definition']);
    assert.deepEqual(detectTechnicalAspects('¿Cómo se construye un muro de tapial?'), [
      'technique',
    ]);
    assert.deepEqual(
      detectTechnicalAspects('¿Cómo se protege un muro de tierra de la humedad?'),
      ['humidity'],
    );
    assert.deepEqual(detectTechnicalAspects('¿Qué ventajas tiene el tapial frente al adobe?'), [
      'advantages',
      'comparison',
    ]);
    assert.deepEqual(detectTechnicalAspects('¿Cuánto cuesta restaurar una tapia?'), [
      'cost',
      'maintenance',
    ]);
    assert.deepEqual(detectTechnicalAspects('¿Cuánto tarda en curar el adobe?'), ['curing']);
  });

  it('reconoce los aspectos que cubre cada fragmento del corpus técnico', () => {
    assert.ok(
      technicalAspectsInText(
        'El adobe es un ladrillo hecho con barro que tiene, tradicionalmente, unos 25 x 35 x 10 cms.',
      ).has('definition'),
    );
    assert.ok(
      technicalAspectsInText(
        'La técnica del tapial consiste en rellenar un encofrado con capas de tierra de 10 a 15 cm compactando cada una con un pistón.',
      ).has('technique'),
    );
    assert.ok(
      technicalAspectsInText(
        'Para garantizar la durabilidad del muro de tierra es importante protegerlo frente a la humedad con aleros y zócalos.',
      ).has('humidity'),
    );
    assert.ok(
      technicalAspectsInText(
        'La tierra puede tener problemas de durabilidad si no se le da mantenimiento, sobre todo si se expone al agua.',
      ).has('maintenance'),
    );
    assert.ok(
      technicalAspectsInText(
        'La tarea principal del diseño antisísmico es asegurar que los muros no caigan hacia el exterior.',
      ).has('seismic'),
    );
  });

  it('mide cobertura y decide parcial, respuesta o abstención', () => {
    const adobe = [
      'El adobe es un ladrillo hecho con barro que tiene, tradicionalmente, unos 25 x 35 x 10 cms.',
    ];
    const complete = assessTechnicalCoverage(['definition'], adobe);
    assert.deepEqual(complete.covered, ['definition']);
    assert.deepEqual(complete.missing, []);
    assert.equal(technicalDecisionFor({ coverage: complete, hasEvidence: true }), 'answer');

    const partial = assessTechnicalCoverage(['definition', 'curing'], adobe);
    assert.deepEqual(partial.missing, ['curing']);
    assert.equal(technicalDecisionFor({ coverage: partial, hasEvidence: true }), 'partial');

    const cost = assessTechnicalCoverage(
      ['cost'],
      ['La tierra puede tener problemas de durabilidad si no se le da mantenimiento.'],
    );
    assert.equal(technicalDecisionFor({ coverage: cost, hasEvidence: true }), 'abstain_no_evidence');

    const empty = assessTechnicalCoverage([], []);
    assert.equal(technicalDecisionFor({ coverage: empty, hasEvidence: false }), 'abstain_no_evidence');
  });

  it('prioriza los fragmentos que cubren el aspecto pedido', () => {
    const scored = [
      {
        item: { id: 'general', text: 'El adobe es un bloque de barro moldeado a mano.' },
        score: 0.9,
        accepted: true,
      },
      {
        item: {
          id: 'curado',
          text: 'La cura completa del adobe toma unos 30 días y el ladrillo queda tan fuerte como el cemento.',
        },
        score: 0.7,
        accepted: true,
      },
    ];
    const ids = technicalAspectCoverageIds(scored, ['curing']);

    assert.ok(ids.has('curado'));
    assert.equal(ids.has('general'), false);
  });

  it('redacta el aviso parcial con las etiquetas técnicas', () => {
    assert.equal(
      technicalPartialNotice(['curing', 'cost']),
      'No tengo información técnica verificada sobre su tiempo de curado o secado y costos o presupuestos verificados.',
    );
  });
});
