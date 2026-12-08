// Capa de decisión del asistente turístico.
//
// El bot no decide si «sabe» por la similitud del fragmento más cercano: antes
// comprueba qué aspecto de la pregunta está cubierto por la evidencia y qué
// falta. Así puede responder de forma parcial y transparente en vez de rellenar
// con un fragmento tangencial.

import { CHUNK_ASPECTS } from '../databases/models/ragContract.js';

export const ANSWER_DECISIONS = Object.freeze([
  'answer',
  'partial',
  'clarify',
  'abstain_no_evidence',
  'abstain_out_of_scope',
  'abstain_current_status',
  'refuse',
]);

export const ASPECTS = Object.freeze([...CHUNK_ASPECTS]);

// Etiqueta que se muestra cuando falta un aspecto. No se promete nada que el
// corpus no tenga: se describe el límite con palabras comprensibles.
export const ASPECT_LABELS = Object.freeze({
  identity: 'su definición',
  geography: 'su ubicación',
  history: 'sus fechas históricas',
  founding: 'la fecha y el responsable de su fundación',
  biography: 'su biografía (nacimiento, muerte y trayectoria)',
  role: 'su rol histórico',
  ownership: 'la propiedad documentada',
  authorship: 'la autoría o quién la construyó',
  architecture: 'los detalles de arquitectura',
  collection: 'la colección del museo',
  visit: 'datos de visita verificados',
  current_status: 'horarios, precios o estado actual',
  curiosity: 'datos curiosos verificados',
  event: 'los hechos históricos',
  tradition: 'las tradiciones',
  relations: 'la relación documentada entre ambos',
});

// Orden de prioridad: una pregunta por la propiedad no debe clasificarse como
// biografía solo porque empiece por «quién fue».
const QUESTION_ASPECT_RULES = [
  { aspect: 'current_status', pattern: /\b(?:horario|horarios|abierto|cerrada?|precio|tarifas?|cuanto cuesta|cuesta|entradas?|apertura|estado actual|sigue abierto)\b/u },
  { aspect: 'ownership', pattern: /\b(?:a quien (?:le )?(?:pertenec|perteneci)|pertenecia|pertenece|pertenecio|propietari[oa]|duen[oa]|duena|posee|poseia|familia .{0,40}(?:posee|habita|vivia)|donacion|dono|hereder[oa])\b/u },
  { aspect: 'authorship', pattern: /\b(?:(?:propietari[oa]|duen[oa])\s+(?:original|primer[oa])|quien (?:la |lo |las |los )?(?:construyo|edifico|diseno)|constructor\w*|arquitecto\w*|autoria|quien hizo)\b/u },
  { aspect: 'biography', pattern: /\b(?:quien (?:fue|era|es)|biografia\w*|nacio|murio|donde nacio|trayectoria|presidente\w*|procer\w*|personaje\w*)\b/u },
  { aspect: 'collection', pattern: /\b(?:coleccion\w*|exhib\w*|muestra\w*|pieza\w*|arqueologic\w*|antropologic\w*|paleontologic\w*|que hay en el museo)\b/u },
  { aspect: 'curiosity', pattern: /\b(?:curios\w*|anedot\w*|dato curioso|sabias|peculiar\w*|que lo hace especial)\b/u },
  { aspect: 'visit', pattern: /\b(?:visit\w*|como llego|como llegar|recorrido\w*|donde queda|acceso\w*|recomendacion\w*)\b/u },
  { aspect: 'founding', pattern: /\b(?:quien fundo|fundacion\w*|cuando se fundo|fundador\w*|fundo)\b/u },
  { aspect: 'history', pattern: /\b(?:historia\w*|cuando (?:se )?(?:construy|fund|edific|inaugur)\w*|fundacion\w*|fundo|siglo\w*|anos?|origen\w*|antiguedad\w*)\b/u },
  { aspect: 'architecture', pattern: /\b(?:arquitectur\w*|estilo\w*|material\w*|balcon\w*|fachada\w*|tapia\w*|adobe\w*|bahareque\w*|madera\w*|tecnic\w*)\b/u },
  { aspect: 'tradition', pattern: /\b(?:fiesta\w*|tradicion\w*|celebracion\w*|gastronom\w*|plato\w*|dulce\w*|musica\w*|danza\w*|feria\w*)\b/u },
  { aspect: 'event', pattern: /\b(?:guerra\w*|grito\w*|batalla\w*|independencia|federacion\w*|que paso|sucedio|conflicto\w*)\b/u },
  { aspect: 'relations', pattern: /\b(?:relacion\w*|vinculacion\w*|vinculad[oa]s?|conexion\w*|que tiene que ver)\b/u },
  { aspect: 'geography', pattern: /\b(?:donde (?:esta|queda)|ubicacion\w*|ubicad[oa]s?|direccion\w*|coordenadas|municipio\w*|region\w*)\b/u },
  { aspect: 'identity', pattern: /^\s*(?:¿|\?)?\s*(?:que es|que son|de que se trata|hablame de|cuentame|dame informacion|informacion (?:sobre|de))\b/u },
];

// Vocabulario que demuestra que un fragmento cubre un aspecto. No basta con que
// el fragmento sea «parecido»: la frase tiene que aportar el dato del aspecto.
const EVIDENCE_ASPECT_RULES = [
  {
    aspect: 'authorship',
    pattern: /\b(?:(?:construid[oa]|construy[oó]|erigid[oa]|erigi[oó]|disenad[oa]|disen[oó]|edific[oó])\b.{0,80}\bpor|obra de|arquitecto\w*|constructor\w*|maestro de obra)\b/u,
  },
  {
    aspect: 'ownership',
    pattern: /\b(?:propietari[oa]s?|duen[oa]s?|posee\w*|poseia|pertenec\w*|familia .{0,40}(?:posee|habita|vivia)|donad[oa]|donacion\w*|hereder[oa]s?)\b/u,
  },
  {
    aspect: 'biography',
    pattern: /\b(?:nacio\b.{0,60}\b(?:1[0-9]{3}|20[0-9]{2})|murio\b.{0,60}\b(?:1[0-9]{3}|20[0-9]{2})|presidente\w*|fue (?:un|una) (?:militar|politico|sacerdote|pintor|musico|arquitecto)|biografia\w*|trayectoria|exilio)\b/u,
  },
  {
    aspect: 'role',
    pattern: /\b(?:fundo|fundador\w*|protagonista\w*|lider\w*|caudillo\w*|heroe|procer\w*|impulsor\w*|establecio|creo)\b/u,
  },
  {
    aspect: 'collection',
    pattern: /\b(?:coleccion\w*|exhib\w*|arqueologic\w*|antropologic\w*|paleontologic\w*|museo\w*|pieza\w*)\b/u,
  },
  {
    aspect: 'architecture',
    pattern: /\b(?:arquitectur\w*|balcon\w*|fachada\w*|tapia\w*|adobe\w*|bahareque\w*|carpinteria\w*|mudejar\w*|estilo\w*|columnas?|muro\w*|corredor\w*|patio\w*)\b/u,
  },
  {
    aspect: 'history',
    pattern: /\b(?:siglo\w*|1[0-9]{3}|20[0-9]{2}|se construy\w*|se erigi\w*|se inaugur\w*|se fund\w*|fundacion\w*|restaurad\w*|reconstru\w*|antiguedad\w*)\b/u,
  },
  {
    aspect: 'founding',
    pattern: /\b(?:fundad[oa]|fund[oó]|fundador\w*)\b/u,
  },
  {
    aspect: 'event',
    pattern: /\b(?:guerra\w*|grito\w*|batalla\w*|federacion\w*|conflicto\w*|inscripcion\w*|inscrit\w*)\b/u,
  },
  {
    aspect: 'relations',
    pattern: /\b(?:recuerda|conmemora|homenaje\w*|vinculad[oa]s?|en honor a)\b/u,
  },
  {
    aspect: 'tradition',
    pattern: /\b(?:fiesta\w*|tradicion\w*|celebra\w*|gastronom\w*|plato\w*|dulce\w*|musica\w*|danza\w*|feria\w*)\b/u,
  },
  {
    aspect: 'visit',
    pattern: /\b(?:visit\w*|recorrido\w*|observa\w*|antes de ir|recomend\w*|acceso\w*|como llegar)\b/u,
  },
  {
    aspect: 'current_status',
    pattern: /\b(?:abierto|cerrado|horario\w*|precio\w*|tarifa\w*|entrada\w*|apertura)\b/u,
  },
  {
    aspect: 'curiosity',
    pattern: /\b(?:curios\w*|anedot\w*|segun cronicas|tradicion oral|se dice que|remate\w*)\b/u,
  },
  {
    aspect: 'geography',
    pattern: /\b(?:direccion|coordenadas|municipio|se ubica|queda en|esta en|circuito)\b/u,
  },
  {
    aspect: 'identity',
    pattern: /\b(?:es|fue|son|fueron)\s+(?:el|la|los|las|un|una|uno|unico|unica)\b|se trata de|consiste en|conocid[oa] como/u,
  },
];

// Quitar tildes antes de probar los patrones evita el fallo clásico de `\b`:
// en JavaScript «ó» no es un carácter de palabra, así que `fund[oó]\b` no
// coincide con «fundó». Con el texto normalizado el límite de palabra funciona.
function normalizeForAspects(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/gu, '')
    .toLowerCase();
}

export function detectRequestedAspects(question) {
  const text = normalizeForAspects(question);
  const aspects = [];

  for (const rule of QUESTION_ASPECT_RULES) {
    if (rule.pattern.test(text) && !aspects.includes(rule.aspect)) {
      aspects.push(rule.aspect);
    }
  }

  // «Quién es el dueño» no pide una biografía: pide la propiedad. Cuando hay
  // un aspecto relacional explícito, la biografía solo se conserva si la
  // pregunta la nombra de verdad.
  const explicitBiography = /\b(?:biograf\w*|nacio|murio|trayectoria|vida de)\b/u.test(text);
  const specificAspect = aspects.some((aspect) =>
    ['ownership', 'authorship', 'collection', 'current_status', 'founding', 'relations'].includes(
      aspect,
    ),
  );
  const biographyIndex = aspects.indexOf('biography');

  if (!explicitBiography && specificAspect && biographyIndex >= 0) {
    aspects.splice(biographyIndex, 1);
  }

  return aspects;
}

export function aspectsInText(text) {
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
 * Compara los aspectos pedidos con los que la evidencia seleccionada cubre.
 * `role` cubre parcialmente una biografía: saber que alguien fundó una ciudad
 * es un dato de su vida, pero no es su biografía completa. Por eso el parcial
 * puede apoyarse en `role` y declarar la biografía como faltante.
 */
export function assessCoverage(requestedAspects, evidenceTexts) {
  const supported = new Set();

  for (const text of evidenceTexts) {
    for (const aspect of aspectsInText(text)) {
      supported.add(aspect);
    }
  }

  const requested = requestedAspects;
  const covered = requested.filter((aspect) => supported.has(aspect));
  const missing = requested.filter((aspect) => !covered.includes(aspect));

  return { requested, covered, missing, supported };
}

export function decisionFor({ coverage, hasEvidence }) {
  if (!hasEvidence) {
    return 'abstain_no_evidence';
  }
  // Sin un aspecto explícito (una frase informativa, una consulta abierta) la
  // evidencia pertinente basta: no hay nada que declarar como faltante.
  if (!coverage.requested.length) {
    return 'answer';
  }
  if (coverage.covered.length === 0) {
    return 'partial';
  }
  if (coverage.missing.length === 0) {
    return 'answer';
  }

  return 'partial';
}

export function joinAspectLabels(aspects) {
  const labels = aspects.map((aspect) => ASPECT_LABELS[aspect]).filter(Boolean);

  if (labels.length <= 1) {
    return labels[0] ?? '';
  }

  return `${labels.slice(0, -1).join(', ')} y ${labels.at(-1)}`;
}

export function partialNotice(missingAspects) {
  const labels = joinAspectLabels(missingAspects);

  return labels
    ? `No tengo información verificada sobre ${labels}.`
    : 'No tengo información verificada sobre ese aspecto.';
}
