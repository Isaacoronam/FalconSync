// Registro de entidades de la guía turística de Coro y el estado Falcón.
//
// El corpus está organizado por POI: sabe describir una casa, pero no distingue
// «Casa de los Arcaya» de la familia Arcaya ni evita responder «quién fue Juan
// de Ampíes» con una calle homónima. Este registro aporta la capa mínima de
// identidad y alias que la recuperación necesita para no confundir entidades.
//
// Las entidades no aportan hechos: solo nombres, alias y tipo. La evidencia
// sigue viviendo en el corpus y toda afirmación se cita desde allí.

export const DOMAIN_ID = 'coro-falcon';

const normalize = (value) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim();

const padded = (value) => ` ${normalize(value)} `;

// Una pregunta de biografía no es lo mismo que una pregunta por la propiedad o
// por la ubicación. Solo las preguntas de persona activan los alias débiles
// (un apellido suelto), que de otro modo confundirían «Falcón» con el estado.
const BIOGRAPHY_QUESTION_PATTERN =
  /\b(?:qui[eé]n (?:fue|era|es)|biograf[ií]a|vida de|trayectoria de|naci[oó]|muri[oó]|presidente|pr[oó]cer|personaje)\b/iu;

// «Coro» también es un grupo de voces. Si la pregunta usa el término musical,
// no debe activar la ciudad ni recuperar su patrimonio.
export const CHOIR_PATTERN =
  /\bcoro\s+(?:musical|polif[oó]nico|de\s+(?:la\s+)?iglesia|de\s+voces|infantil|juvenil)\b|\b(?:cantar|canta|cantamos)\s+en\s+(?:el\s+)?coro\b|\bcoral\b/iu;

/**
 * @typedef {'person'|'place'|'event'|'topic'|'institution'|'tradition'} EntityType
 *
 * @typedef {object} Entity
 * @property {string} id
 * @property {EntityType} type
 * @property {string} canonicalName
 * @property {string[]} strongAliases  Nombres que identifican la entidad sin contexto.
 * @property {string[]} [weakAliases]  Apellidos o términos que solo valen en preguntas de persona.
 * @property {string} [poiSlug]        Lugar del catálogo al que corresponde.
 * @property {boolean} [evidenceRequired] Si la evidencia debe mencionar la entidad.
 */

/** @type {Entity[]} */
export const ENTITIES = [
  {
    id: 'casa-balcon-de-los-arcaya',
    type: 'place',
    canonicalName: 'Casa Balcón de los Arcaya',
    strongAliases: [
      'casa balcon de los arcaya',
      'casa de los arcaya',
      'balcon de los arcaya',
      'casa balcon',
    ],
    poiSlug: 'casa-balcon-de-los-arcaya',
    evidenceRequired: true,
  },
  {
    id: 'museo-jose-maria-cruxent',
    type: 'institution',
    canonicalName: 'Museo José María Cruxent',
    strongAliases: ['museo jose maria cruxent', 'museo cruxent'],
    evidenceRequired: true,
  },
  {
    id: 'juan-de-ampies',
    type: 'person',
    canonicalName: 'Juan de Ampíes',
    strongAliases: ['juan de ampies', 'juan ampies'],
    weakAliases: ['ampies'],
    evidenceRequired: true,
  },
  {
    id: 'juan-crisostomo-falcon',
    type: 'person',
    canonicalName: 'Juan Crisóstomo Falcón',
    strongAliases: ['juan crisostomo falcon', 'crisostomo falcon', 'juan falcon'],
    weakAliases: ['falcon'],
    evidenceRequired: true,
  },
  {
    id: 'ezequiel-zamora',
    type: 'person',
    canonicalName: 'Ezequiel Zamora',
    strongAliases: ['ezequiel zamora'],
    weakAliases: ['zamora'],
    evidenceRequired: true,
  },
  {
    id: 'jose-maria-cruxent',
    type: 'person',
    canonicalName: 'José María Cruxent',
    strongAliases: ['jose maria cruxent', 'jose cruxent'],
    weakAliases: ['cruxent'],
    evidenceRequired: true,
  },
  {
    id: 'familia-arcaya',
    type: 'person',
    canonicalName: 'Familia Arcaya',
    strongAliases: ['familia arcaya'],
    evidenceRequired: true,
  },
  {
    id: 'ana-arcaya-de-faria',
    type: 'person',
    canonicalName: 'Ana Arcaya de Faría',
    strongAliases: ['ana arcaya de faria', 'ana arcaya'],
    evidenceRequired: true,
  },
  {
    id: 'ali-primera',
    type: 'person',
    canonicalName: 'Alí Primera',
    strongAliases: ['ali primera'],
    evidenceRequired: true,
  },
  {
    id: 'arcadio-gonzalez-acosta',
    type: 'person',
    canonicalName: 'Arcadio González Acosta',
    strongAliases: ['arcadio gonzalez acosta', 'arcadio gonzalez'],
    evidenceRequired: true,
  },
  {
    id: 'coro-ciudad',
    type: 'place',
    canonicalName: 'Coro',
    strongAliases: ['santa ana de coro', 'ciudad de coro', 'coro'],
    evidenceRequired: true,
  },
  {
    id: 'la-vela',
    type: 'place',
    canonicalName: 'La Vela de Coro',
    strongAliases: ['la vela de coro', 'la vela'],
    evidenceRequired: false,
  },
  {
    id: 'estado-falcon',
    type: 'place',
    canonicalName: 'Estado Falcón',
    strongAliases: ['estado falcon', 'estado falcon de venezuela'],
    weakAliases: ['falcon'],
    evidenceRequired: false,
  },
  {
    id: 'medanos-de-coro',
    type: 'place',
    canonicalName: 'Médanos de Coro',
    strongAliases: ['medanos de coro', 'los medanos', 'medanos'],
    poiSlug: 'medanos-de-coro',
    evidenceRequired: false,
  },
  {
    id: 'guerra-federal',
    type: 'event',
    canonicalName: 'Guerra Federal',
    strongAliases: ['guerra federal', 'guerra de los cinco anos'],
    evidenceRequired: true,
  },
  {
    id: 'grito-de-la-federacion',
    type: 'event',
    canonicalName: 'Grito de la Federación',
    strongAliases: ['grito de la federacion'],
    evidenceRequired: true,
  },
  {
    id: 'fundacion-de-coro',
    type: 'event',
    canonicalName: 'Fundación de Coro',
    strongAliases: ['fundacion de coro'],
    evidenceRequired: false,
  },
  {
    id: 'unesco',
    type: 'institution',
    canonicalName: 'UNESCO',
    strongAliases: ['unesco', 'patrimonio mundial', 'lista del patrimonio mundial'],
    evidenceRequired: false,
  },
  {
    id: 'falconsync',
    type: 'institution',
    canonicalName: 'FALCONSYNC',
    strongAliases: ['falconsync', 'falcon sync'],
    evidenceRequired: false,
  },
  {
    id: 'arquitectura-de-tierra',
    type: 'topic',
    canonicalName: 'Arquitectura de tierra',
    strongAliases: ['arquitectura de tierra'],
    weakAliases: ['tapia', 'tapial', 'adobe', 'bahareque', 'muro de tierra', 'construccion con tierra'],
    evidenceRequired: false,
  },
  {
    id: 'fiestas-de-coro',
    type: 'tradition',
    canonicalName: 'Fiestas de Coro',
    strongAliases: ['fiestas de coro', 'feria de los medanos'],
    evidenceRequired: false,
  },
];

const ENTITY_BY_ID = new Map(ENTITIES.map((entity) => [entity.id, entity]));
const POI_ENTITY_BY_SLUG = new Map(
  ENTITIES.filter((entity) => entity.poiSlug).map((entity) => [entity.poiSlug, entity]),
);

// Términos que sitúan una pregunta dentro de la guía. La lista es deliberadamente
// amplia en patrimonio y deliberadamente cerrada en temas ajenos: si la pregunta
// no aporta ninguna señal, el asistente se abstiene en vez de buscar el fragmento
// más parecido.
const DOMAIN_TERMS = [
  'coro',
  'falcon',
  'venezuela',
  'venezolano',
  'venezolana',
  'patrimonio',
  'unesco',
  'colonial',
  'colonia',
  'arquitectura',
  'tapia',
  'tapial',
  'adobe',
  'bahareque',
  'medano',
  'medanos',
  'duna',
  'casa',
  'ciudad',
  'museo',
  'iglesia',
  'catedral',
  'plaza',
  'arco',
  'teatro',
  'monumento',
  'falconsync',
  'la vela',
  'paraguana',
  'sierra',
  'gastronomia',
  'tradicion',
  'fiesta',
  'santa ana',
  'casco historico',
  'poi',
  'turismo',
  'turista',
  'mapa',
  'check in',
  'insignia',
  'visita 360',
  'geolocalizacion',
  'restauracion',
  'conservacion',
  'balcon',
  'historia de coro',
  'estado falcon',
];
const DOMAIN_PATTERN = new RegExp(`\\b(?:${DOMAIN_TERMS.map((term) => term.replace(/ /gu, '\\s+')).join('|')})\\b`, 'iu');

export function getEntity(id) {
  return ENTITY_BY_ID.get(id) ?? null;
}

export function getEntityByPoiSlug(slug) {
  return POI_ENTITY_BY_SLUG.get(slug) ?? null;
}

export function isDomainQuestion(question) {
  return DOMAIN_PATTERN.test(normalize(question));
}

export function isChoirQuestion(question) {
  return CHOIR_PATTERN.test(question);
}

function aliasMatchScore(entity, question) {
  let best = 0;
  for (const alias of entity.strongAliases) {
    if (padded(question).includes(` ${alias} `)) {
      best = Math.max(best, alias.length);
    }
  }

  return best;
}

/**
 * Resuelve las entidades nombradas en la pregunta. Devuelve solo coincidencias
 * fuertes y, cuando la pregunta es biográfica, los apellidos sueltos de una
 * persona. Una coincidencia fuerte gana sobre los alias débiles de otras
 * entidades: «estado Falcón» no activa a Juan Crisóstomo Falcón.
 */
export function resolveEntities(question) {
  const text = padded(question);
  const strong = [];

  for (const entity of ENTITIES) {
    const score = aliasMatchScore(entity, question);
    if (score > 0) {
      strong.push({ entity, strength: 'strong', score });
    }
  }

  const strongIds = new Set(strong.map(({ entity }) => entity.id));
  const weak = [];
  const biographyQuestion = BIOGRAPHY_QUESTION_PATTERN.test(question);

  for (const entity of ENTITIES) {
    if (strongIds.has(entity.id)) {
      continue;
    }

    const alias = (entity.weakAliases ?? []).find((candidate) =>
      text.includes(` ${candidate} `),
    );

    if (!alias) {
      continue;
    }
    // Un apellido suelto solo identifica a una persona en una pregunta
    // biográfica; en cualquier otra pregunta «Falcón» es el estado.
    if (entity.type === 'person' && biographyQuestion) {
      weak.push({ entity, strength: 'weak', score: alias.length });
    } else if (entity.type === 'place' && !biographyQuestion) {
      weak.push({ entity, strength: 'weak', score: alias.length });
    }
  }

  return [...strong, ...weak]
    .sort((left, right) => {
      if (left.strength !== right.strength) {
        return left.strength === 'strong' ? -1 : 1;
      }

      return right.score - left.score;
    })
    .map(({ entity, strength }) => ({ entity, strength }));
}

export function entityMentions(entity, value, { includeWeak = false } = {}) {
  const text = padded(value);
  const aliases = includeWeak
    ? [...entity.strongAliases, ...(entity.weakAliases ?? [])]
    : entity.strongAliases;

  return aliases.some((alias) => text.includes(` ${alias} `));
}

// Posición de la primera mención de la entidad. Sirve para distinguir el
// sujeto de la frase («Coro es una ciudad») de una mención dentro de un nombre
// ajeno («Museo Diocesano de Coro»).
export function entityMentionIndex(entity, value) {
  const text = padded(value);
  let best = -1;

  for (const alias of entity.strongAliases) {
    const index = text.indexOf(` ${alias} `);

    if (index >= 0 && (best < 0 || index < best)) {
      best = index;
    }
  }

  return best;
}

/**
 * Elige la entidad principal de la pregunta. Un POI publicado siempre gana:
 * su ficha es la evidencia más concreta. Si no hay POI, gana la primera
 * coincidencia fuerte; los alias débiles solo se usan cuando no hay nada mejor.
 */
export function primaryEntity(resolved) {
  if (!resolved.length) {
    return null;
  }

  const strongPlace = resolved.find(
    ({ entity, strength }) => strength === 'strong' && entity.type === 'place',
  );

  return (strongPlace ?? resolved[0]).entity;
}

export const DOMAIN_SUGGESTIONS = Object.freeze([
  '¿Qué es Coro?',
  '¿Qué lugares puedo visitar en Coro?',
  '¿Quién fundó Coro?',
]);
