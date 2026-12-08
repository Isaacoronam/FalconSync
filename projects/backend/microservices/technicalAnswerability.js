// Capa de decisión del asistente técnico.
//
// El asistente técnico no comparte los aspectos del turista: una pregunta por
// «humedad», «sismo» o «curado» no es una pregunta por la historia o la
// propiedad de un lugar. Este módulo decide qué aspecto técnico pide la
// pregunta, qué aspectos cubre la evidencia y si corresponde responder,
// responder de forma parcial o abstenerse.
//
// No aporta hechos: solo clasifica la pregunta y mide la cobertura del texto
// recuperado. Toda afirmación sigue viniendo de una cita del corpus.

export const TECHNICAL_ASPECTS = Object.freeze([
  'definition',
  'composition',
  'technique',
  'curing',
  'durability',
  'humidity',
  'seismic',
  'pathology',
  'maintenance',
  'advantages',
  'limitations',
  'comparison',
  'cost',
]);

export const TECHNICAL_ASPECT_LABELS = Object.freeze({
  definition: 'su definición',
  composition: 'su composición o mezcla',
  technique: 'su proceso constructivo',
  curing: 'su tiempo de curado o secado',
  durability: 'su durabilidad o resistencia',
  humidity: 'su protección frente a la humedad',
  seismic: 'su comportamiento sísmico',
  pathology: 'sus lesiones o patologías',
  maintenance: 'su mantenimiento o intervención',
  advantages: 'sus ventajas',
  limitations: 'sus limitaciones',
  comparison: 'la comparación entre técnicas',
  cost: 'costos o presupuestos verificados',
});

// Orden de prioridad. Una pregunta por costos no debe clasificarse como
// «mantenimiento» solo porque incluya «restaurar»; y una pregunta por humedad
// no debe perderse entre «durabilidad» y «patología».
const QUESTION_ASPECT_RULES = [
  {
    aspect: 'cost',
    pattern:
      /\b(?:cuanto (?:cuesta|sale|vale)|precio\w*|costo\w*|coste\w*|presupuesto\w*|tarifa\w*|honorarios?)\b/u,
  },
  {
    aspect: 'curing',
    pattern:
      /\b(?:curado|curar|cura\b|secado|secar|cuanto tarda|dias de (?:curado|secado)|fraguado)\b/u,
  },
  {
    aspect: 'humidity',
    pattern:
      /\b(?:humedad|lluvia\w*|agua|moja\w*|filtracion\w*|capilaridad|erosio\w*|alero\w*|zocalo\w*|drenaje|impermeab\w*)\b/u,
  },
  {
    aspect: 'seismic',
    pattern: /\b(?:sismo\w*|terremoto\w*|antisismic\w*|sismic\w*)\b/u,
  },
  {
    aspect: 'pathology',
    pattern:
      /\b(?:fisura\w*|grieta\w*|dano\w*|deterioro\w*|patolog\w*|desmoron\w*|lesion\w*|traccion|estabilidad)\b/u,
  },
  {
    aspect: 'maintenance',
    pattern:
      /\b(?:mantenimiento|mantener|mantiene|reparar|reparacion\w*|conservar|conservacion\w*|intervencion\w*|restaurar|restauracion\w*|revoque\w*|recubrimiento\w*)\b/u,
  },
  {
    aspect: 'durability',
    pattern: /\b(?:durab\w*|resistencia|resistente\w*|vida util|desgaste|fuerte)\b/u,
  },
  {
    aspect: 'composition',
    pattern:
      /\b(?:material\w*|mezcla\w*|composicion\w*|ingrediente\w*|arcilla|arena|paja|cal\b|proporcion\w*)\b/u,
  },
  {
    aspect: 'technique',
    pattern:
      /\b(?:como (?:se )?(?:construye|hace|fabrica|prepara|elabora)|tecnica\w*|proceso\w*|encofrado\w*|molde\w*|compacta\w*|apisona\w*|colocacion|levantar)\b/u,
  },
  {
    aspect: 'advantages',
    pattern: /\b(?:ventaja\w*|beneficio\w*|bondad\w*|por que usar|conviene|virtudes?)\b/u,
  },
  {
    aspect: 'limitations',
    pattern:
      /\b(?:limitacion\w*|desventaja\w*|inconveniente\w*|problema\w*|riesgo\w*|debilidad\w*)\b/u,
  },
  {
    aspect: 'comparison',
    pattern: /\b(?:diferencia\w*|comparar|comparacion\w*|versus|frente al?\b|mejor que)\b/u,
  },
  {
    aspect: 'definition',
    pattern:
      /^\s*(?:¿|\?)?\s*(?:que es|que son|definicion\w*|en que consiste|de que se trata|hablame de|cuentame)\b/u,
  },
];

// Vocabulario que demuestra que el fragmento cubre el aspecto. No basta con
// que el fragmento sea «parecido»: la frase tiene que aportar el dato pedido.
const EVIDENCE_ASPECT_RULES = [
  {
    aspect: 'definition',
    pattern:
      /\b(?:es|son)\s+(?:un|una|el|la|los|las|barro|tierra|ladrillo|bloque|tecnica|sistema|material|mezcla|obra|abundante|economico|reciclable|resistente|durable|fuerte|aislante)\b|\bse conoce\b|\bconsiste en\b|\bse trata de\b|\bdenominacion\b/u,
  },
  {
    aspect: 'composition',
    pattern:
      /\b(?:mezcla|contiene|composicion|ingrediente\w*|arcilla|arena|paja|cal\b|proporcion\w*|particulas?)\b/u,
  },
  {
    aspect: 'technique',
    pattern:
      /\b(?:se construye|se fabrica|se prepara|se produce|producido|encofrado|molde\w*|compact\w*|apisonad\w*|rellenando|colocacion|levantar)\b/u,
  },
  {
    aspect: 'curing',
    pattern: /\b(?:cura\b|curado|secado|secados?|fraguado|dias)\b.{0,40}\b(?:30|20|10|dias|aire libre)\b|\bcura completa\b/u,
  },
  {
    aspect: 'durability',
    pattern:
      /\b(?:durab\w*|resistencia|resistente\w*|vida util|desgaste|fuerte como)\b/u,
  },
  {
    aspect: 'humidity',
    pattern:
      /\b(?:humedad|lluvia\w*|agua|absorcion\w*|capilaridad|erosio\w*|alero\w*|zocalo\w*|drenaje|impermeab\w*)\b/u,
  },
  {
    aspect: 'seismic',
    pattern: /\b(?:sismo\w*|terremoto\w*|antisismic\w*|sismic\w*|muros no caigan)\b/u,
  },
  {
    aspect: 'pathology',
    pattern:
      /\b(?:fisura\w*|grieta\w*|dano\w*|deterioro\w*|patolog\w*|desmoron\w*|lesion\w*|retraccion\w*|traccion|falta de estabilidad)\b/u,
  },
  {
    aspect: 'maintenance',
    pattern:
      /\b(?:mantenimiento|reparacion\w*|conservacion\w*|intervencion\w*|restauracion\w*|revoque\w*|recubrimiento\w*)\b/u,
  },
  {
    aspect: 'advantages',
    pattern:
      /\b(?:ventaja\w*|beneficio\w*|abundante|economico|reciclable|aislamiento|no es atacado por el fuego|no se considera combustible|mayor resistencia)\b/u,
  },
  {
    aspect: 'limitations',
    pattern:
      /\b(?:desventaja\w*|inconveniente\w*|limitacion\w*|problema\w*|riesgo\w*|debilidad\w*|falta de estabilidad|no tiene resistencia|poca resistencia|reduce el area)\b/u,
  },
  {
    aspect: 'comparison',
    pattern: /\b(?:mayor\b.{0,60}\bque|a diferencia|mientras que|en cambio|frente a)\b/u,
  },
];

// Quitar tildes antes de probar los patrones evita el fallo clásico de `\b`:
// en JavaScript «ó» no es un carácter de palabra, así que `curó\b` no coincide.
function normalizeForAspects(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/gu, '')
    .toLowerCase();
}

export function detectTechnicalAspects(question) {
  const text = normalizeForAspects(question);
  const aspects = [];

  for (const rule of QUESTION_ASPECT_RULES) {
    if (rule.pattern.test(text) && !aspects.includes(rule.aspect)) {
      aspects.push(rule.aspect);
    }
  }

  return aspects;
}

export function technicalAspectsInText(text) {
  const normalized = normalizeForAspects(text);
  const found = new Set();

  for (const rule of EVIDENCE_ASPECT_RULES) {
    if (rule.pattern.test(normalized)) {
      found.add(rule.aspect);
    }
  }

  return found;
}

/**
 * Prioriza, para cada aspecto pedido, el fragmento aceptado que mejor lo
 * cubre. Es la misma idea que usa el turista con sus aspectos, aplicada al
 * vocabulario técnico.
 */
export function technicalAspectCoverageIds(scored, requestedAspects) {
  if (!requestedAspects.length) {
    return new Set();
  }

  const best = new Map();

  for (const entry of scored) {
    if (!entry.accepted) {
      continue;
    }

    const supported = technicalAspectsInText(entry.item.text);

    for (const aspect of requestedAspects) {
      if (!supported.has(aspect)) {
        continue;
      }

      const current = best.get(aspect);
      if (!current || entry.score > current.score) {
        best.set(aspect, entry);
      }
    }
  }

  return new Set([...best.values()].map((entry) => entry.item.id));
}

export function assessTechnicalCoverage(requestedAspects, evidenceTexts) {
  const supported = new Set();

  for (const text of evidenceTexts) {
    for (const aspect of technicalAspectsInText(text)) {
      supported.add(aspect);
    }
  }

  const requested = [...new Set(requestedAspects)];
  const covered = requested.filter((aspect) => supported.has(aspect));
  const missing = requested.filter((aspect) => !covered.includes(aspect));

  return { requested, covered, missing, supported };
}

/**
 * Decisión técnica:
 * - sin evidencia, no hay respuesta;
 * - un costo pedido y no documentado no se sustituye con mantenimiento;
 * - si la evidencia no cubre ningún aspecto pedido, se abstiene;
 * - si cubre algunos y faltan otros, responde de forma parcial;
 * - si cubre todo, responde.
 */
export function technicalDecisionFor({ coverage, hasEvidence }) {
  if (!hasEvidence) {
    return 'abstain_no_evidence';
  }
  if (!coverage.requested.length) {
    return 'answer';
  }
  if (coverage.missing.includes('cost')) {
    return 'abstain_no_evidence';
  }
  if (coverage.covered.length === 0) {
    return 'abstain_no_evidence';
  }
  if (coverage.missing.length) {
    return 'partial';
  }

  return 'answer';
}

function joinTechnicalLabels(aspects) {
  const labels = aspects.map((aspect) => TECHNICAL_ASPECT_LABELS[aspect]).filter(Boolean);

  if (!labels.length) {
    return '';
  }
  if (labels.length === 1) {
    return labels[0];
  }

  return `${labels.slice(0, -1).join(', ')} y ${labels.at(-1)}`;
}

export function technicalPartialNotice(missingAspects) {
  const labels = joinTechnicalLabels(missingAspects);

  return labels
    ? `No tengo información técnica verificada sobre ${labels}.`
    : 'No tengo información técnica verificada sobre ese aspecto.';
}
