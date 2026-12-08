export const ANSWER_TYPES = [
  'extractive',
  'structured',
  'contextual',
  'mixed',
  'partial',
  'abstention',
  'clarification',
  'greeting',
  'identity',
  'smalltalk',
  'sources',
  'source_clarification',
];

export const ABSTENTION_REASONS = [
  'NO_EVIDENCE',
  'LOW_COVERAGE',
  'STALE_DATA',
  'RIGHTS_RESTRICTED',
  'CITATION_INVALID',
  'OUT_OF_SCOPE',
  'NO_CURRENT_STATUS',
  'AMBIGUOUS_POI',
  'NEEDS_CONTEXT',
  'ADVERSARIAL',
  'TECHNICAL_SCOPE',
];

export const CITATION_KINDS = ['quote', 'fact', 'context'];

export const ENTITY_TYPES = ['person', 'place', 'event', 'topic', 'institution', 'tradition'];

// Aspectos que un fragmento puede cubrir. La capa de decisión los usa para
// responder de forma parcial: si falta el aspecto preguntado, se declara.
export const CHUNK_ASPECTS = [
  'identity',
  'geography',
  'history',
  'founding',
  'biography',
  'role',
  'ownership',
  'authorship',
  'architecture',
  'collection',
  'visit',
  'current_status',
  'curiosity',
  'event',
  'tradition',
  'relations',
];

export const CLAIM_TYPES = [
  'historical',
  'normative',
  'current_status',
  'technical_guidance',
  'tourism',
  'tradition',
  'context',
];
