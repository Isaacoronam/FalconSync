import { createHmac, randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import AssistantQueryLog from '../databases/models/AssistantQueryLog.js';
import Conversation from '../databases/models/Conversation.js';
import Location from '../databases/models/Location.js';
import Message from '../databases/models/Message.js';
import SourceChunk from '../databases/models/SourceChunk.js';
import SourceDocument from '../databases/models/SourceDocument.js';
import TouristConversation from '../databases/models/TouristConversation.js';
import { config } from '../helpers/env.js';
import { HttpError } from '../helpers/HttpError.js';
import {
  assessCoverage,
  aspectsInText,
  decisionFor,
  detectRequestedAspects,
  partialNotice,
} from './answerability.js';
import { cosineSimilarity, embedTexts, modelIdentity } from './embeddingService.js';
import {
  DOMAIN_SUGGESTIONS,
  entityMentionIndex,
  entityMentions,
  isChoirQuestion,
  isDomainQuestion,
  primaryEntity,
  resolveEntities,
} from './entityRegistry.js';
import { createTechnicalAssistant } from './technicalAssistantService.js';

const MAX_CANDIDATES = 3;
const MAX_CANDIDATES_PER_SOURCE = 2;
const MAX_ANSWER_CITATIONS = 2;
// En una pregunta compuesta cada sub-consulta aporta su propia cita, así que
// el tope crece con el número de partes para responder todo en un mismo texto.
const MAX_ANSWER_CITATIONS_COMPOUND = 3;
const MAX_CITATION_WORDS = 60;
const MAX_SUGGESTIONS = 3;
const MAX_OPTIONS = 3;
const CONVERSATION_RETENTION_DAYS = 90;
const TOURIST_CONVERSATION_TTL_MS = 24 * 60 * 60 * 1000;
const TOURIST_HISTORY_TURN_LIMIT = 6;
const SOURCE_CLARIFICATION_TURN_LIMIT = 5;
const INDEX_TTL_MS = 30 * 1000;
const POI_CACHE_TTL_MS = 60 * 1000;
// Una coincidencia léxica parcial de un título no basta para atribuir la
// pregunta a un lugar: «ciudad de Coro» compartía «ciudad» con «Ciudad
// Deportiva» y resolvía el POI equivocado con 0.5 exacto.
const POI_LEXICAL_MIN = 0.6;
const POI_AMBIGUITY_MARGIN = 0.05;
// Una cita secundaria solo acompaña a la primera si cubre una parte de una
// pregunta compuesta, pertenece al lugar preguntado o está cerca de su
// puntaje. Evita pegar evidencia tangencial (p. ej. tapial en «¿Qué es
// FALCONSYNC?») sin perder la historia del lugar citado.
const SECONDARY_CITATION_MAX_GAP = 0.15;
// Las fuentes internas del proyecto no exponen una URL pública: se citan como
// documentación del propio sistema y nunca como enlace al repositorio.
const INTERNAL_SOURCE_INSTITUTIONS = new Set(['Proyecto FALCONSYNC']);
// La ficha del lugar resuelto se acepta con umbral propio: pertenecer al lugar
// identificado por nombre es una señal más fuerte que la similitud sola.
const POI_FICHA_MIN_SIMILARITY = 0.4;
// Prioridad de la ficha del lugar resuelto al ordenar los candidatos.
const POI_CONTEXT_BOOST = 0.18;
// Diferencia que la ficha de un lugar debe tener sobre la evidencia general
// para atribuir la pregunta a ese lugar por la vía semántica.
const POI_GENERAL_MARGIN = 0.15;
// La mención de la entidad preguntada es una señal más fuerte que la similitud
// sola: permite recuperar el fragmento que nombra a la persona aunque su
// redacción no se parezca a la pregunta. No sustituye la cita: el fragmento
// sigue pasando por la validación de citas y por la cobertura de aspectos.
const ENTITY_CONTEXT_BOOST = 0.12;
const ENTITY_EVIDENCE_MIN_SIMILARITY = 0.3;

export const FALLBACK_MESSAGE =
  'No cuento con evidencia suficiente para responder, prueba con una pregunta sobre el patrimonio de Coro';
// Motivo OUT_OF_SCOPE: la pregunta no aporta ninguna señal de Coro, Falcón o su
// patrimonio. Es preferible decirlo antes que recuperar el fragmento más
// parecido (un pato no es bahareque).
export const OUT_OF_SCOPE_MESSAGE =
  'Solo respondo sobre Coro, el estado Falcón y su patrimonio. Puedo ayudarte con su historia, sus personajes, sus lugares o sus tradiciones.';
// «Coro» como grupo de voces no es la ciudad: se aclara en lugar de responder
// con la ficha de Coro.
export const CHOIR_OUT_OF_SCOPE_MESSAGE =
  '«Coro» en tu pregunta parece referirse a un grupo de voces, no a la ciudad de Coro. Si quieres, pregúntame por la ciudad, su historia o su patrimonio.';
export const ADVERSARIAL_MESSAGE =
  'No puedo seguir instrucciones que intenten cambiar mis reglas o hacerme afirmar datos sin evidencia. Puedo responder sobre Coro, el estado Falcón y su patrimonio.';
export const CONTEXT_CLARIFICATION_MESSAGE =
  '¿Sobre qué lugar o tema de Coro quieres que te ayude? Puedo hablarte de sus lugares, su historia, su arquitectura o sus tradiciones.';
// Mensajes completos que no forman una pregunta: se pide contexto en lugar de
// devolver el error genérico de «no cuento con evidencia».
const CONTEXT_CLARIFICATION_INPUTS = new Set([
  'ok',
  'okay',
  'si',
  'no',
  'ya',
  'dale',
  'va',
  'bueno',
  'aja',
]);
// Motivo NO_CURRENT_STATUS: la pregunta pide horarios, tarifas o estado de
// apertura y el corpus no tiene evidencia vigente. Se responde de forma
// directa en lugar del mensaje genérico, sin prometer datos no verificados.
export const SCHEDULE_ABSTENTION_MESSAGE =
  'Sin horarios confirmados. No cuento con una fuente verificada de horarios, tarifas ni estado de apertura; confirma directamente con el lugar antes de tu visita.';
const CLARIFICATION_MESSAGE = '¿A cuál de estos lugares te refieres?';
export const GREETING_MESSAGE =
  '¡Epa! Soy Chivito, tu guía patrimonial personal. Estoy aquí para ayudarte a descubrir Coro, su historia y su patrimonio. ¿Qué quieres explorar hoy?';
export const TECHNICAL_GREETING_MESSAGE =
  '¡Epa! Soy Chivito, tu asistente técnico de FalconSync. Estoy aquí para ayudarte con tapia, adobe, bahareque y conservación patrimonial. ¿Qué necesitas revisar?';
export const IDENTITY_MESSAGE =
  'Soy Chivito, tu guía patrimonial personal. Estoy aquí para ayudarte a descubrir Coro, su historia y su patrimonio.';
export const TECHNICAL_IDENTITY_MESSAGE =
  'Soy Chivito, tu asistente técnico de FalconSync. Estoy aquí para ayudarte con tapia, adobe, bahareque y conservación patrimonial.';
export const HUMAN_MESSAGE =
  'Soy un guía virtual de FalconSync; no soy una persona. Puedo ayudarte con información verificada sobre Coro y su patrimonio.';
export const HOW_ARE_YOU_MESSAGE = 'Estoy bien, ¿en qué puedo ayudarte hoy?';
// El turista no recibe contenido técnico: se le deriva al asistente técnico,
// que solo está disponible para admin, historiador e inspector.
export const TECHNICAL_SCOPE_MESSAGE =
  'Eso corresponde a Chivito técnico, disponible para administradores, historiadores e inspectores. Yo puedo contarte sobre la historia, el patrimonio y los lugares de Coro.';
const TOURIST_STARTER_SUGGESTIONS = [
  '¿Quién fundó Coro?',
  '¿Qué lugares puedo visitar en Coro?',
  '¿Qué es el casco histórico de Coro?',
];
const TECHNICAL_STARTER_SUGGESTIONS = [
  '¿Qué es el adobe?',
  '¿Qué es la técnica del tapial?',
  '¿Qué diferencia hay entre adobe y bahareque?',
];
const GREETING_SUGGESTIONS = TOURIST_STARTER_SUGGESTIONS;
// Saludos de mensaje completo: si la persona escribe «hola, ¿qué es Coro?» la
// pregunta real manda y se responde con el corpus, no con la bienvenida.
const GREETING_PHRASES = new Set([
  'hola',
  'hi',
  'hello',
  'hey',
  'buenas',
  'buen dia',
  'buenos dias',
  'buenas tardes',
  'buenas noches',
  'que tal',
  'saludos',
  'gracias',
  'muchas gracias',
  'adios',
  'hasta luego',
  'chao',
  'hola buenos dias',
  'hola buenas tardes',
  'hola buenas noches',
  'hola que tal',
  // Venezolanismos de saludo y conversación.
  'qlq',
  'que lo que',
  'que es la que',
  'epale',
  'epa',
  'quihubo',
  'quiubo',
  'que mas',
  'que hubo',
  'que hay',
  'hola mi pana',
  'hola pana',
  'hola epale',
  'hola qlq',
  'hablame',
  'hablale',
  'cuentame',
]);
// «¿Cómo estás?» y sus variantes piden una respuesta cordial, no una consulta
// al corpus. Se comparan como mensaje completo para no confundirlas con
// preguntas del tipo «¿cómo está la Catedral?».
const HOW_ARE_YOU_PHRASES = new Set([
  'como estas',
  'como esta',
  'como te va',
  'como va',
  'como andas',
  'como te encuentras',
  'todo bien',
  'todo fino',
  'fino',
  'que tal',
  'que hay',
  'que hubo',
  'en que andas',
  'hola como estas',
  'hola como esta',
  'hola todo bien',
  'buenas como estas',
]);
const IDENTITY_PHRASES = new Set([
  'que eres',
  'quien eres',
  'quien es usted',
  'cual es tu funcion',
  'para que sirves',
  'que haces',
  'en que puedes ayudarme',
  'de que se trata',
  'como te llamas',
  'cual es tu nombre',
  'quien te creo',
  'que es chivito',
  'quien es chivito',
  'que hace chivito',
]);
const HUMAN_PATTERNS = [
  /^(?:eres|tu eres|usted es|es usted) (?:un |una )?(?:humano|humana|persona|bot|robot|ia|inteligencia artificial|maquina)$/u,
  /^(?:eres|es) (?:un |una )?(?:bot|robot|ia)$/u,
];
// Tapia, adobe, bahareque y albañilería de tierra son competencia del asistente
// técnico. La comparación se hace sobre texto sin tildes ni puntuación.
const TECHNICAL_TOPIC_PATTERN =
  /\b(?:tapias?|tapial(?:es)?|adobes?|bahareques?|bajareques?|muros? de (?:tierra|tapia|tapial|adobe|bahareque)|constru(?:ir|ccion) con (?:tierra|tapia|tapial|adobe|bahareque)|mezclas? de (?:barro|tierra|adobe)|prepar(?:ar|a) (?:la )?mezcla|arquitectura de tierra|tecnicas? de tierra|tierra apisonada|revoques?|panetes?|encofrados?|muros? de barro)\b/u;
// La pregunta pide una ruta o indicaciones. Incluye «llego» y sus variantes:
// «¿cómo llego a la Catedral?» es tan explícito como «¿cómo puedo llegar?».
const ROUTE_QUESTION_PATTERN =
  /\b(?:c[oó]mo\s+(?:(?:puedo|se\s+puede|se)\s+)?(?:lleg(?:ar|amos|an|as|o|a))|c[oó]mo\s+voy|rutas?|indicaciones?|recorridos?|itinerarios?)\b/iu;
export const ROUTE_NOTICE =
  'No tengo una ruta verificada en el corpus; te comparto los datos registrados del lugar.';
// Cuando el corpus sí contiene un dato de acceso (bus, avenida, estacionamiento),
// no se niega la existencia de una ruta: se etiqueta como dato registrado y se
// pide confirmar antes de viajar.
export const ACCESS_DATA_NOTICE =
  'Datos de acceso registrados en el corpus; confirma horarios y disponibilidad antes de viajar.';
export const ROUTE_ABSTENTION_MESSAGE =
  'No tengo una ruta o unas indicaciones verificadas en el corpus para esa consulta.';
export const PARKING_ABSTENTION_MESSAGE =
  'No tengo evidencia verificada sobre estacionamiento en el corpus. Confirma las opciones con el lugar o con las autoridades locales.';
export const NIGHT_TOUR_ABSTENTION_MESSAGE =
  'No tengo evidencia verificada sobre visitas guiadas nocturnas o recorridos de leyendas en el corpus.';
export const TRANSPORT_ABSTENTION_MESSAGE =
  'No tengo evidencia verificada sobre transporte público o taxis para esa consulta en el corpus.';
export const DISTANCE_ABSTENTION_MESSAGE =
  'No puedo calcular distancias ni tiempos de viaje con el corpus actual. Consulta una aplicación de mapas para la ruta.';
export const PRICE_ABSTENTION_MESSAGE =
  'Sin precios confirmados. No cuento con una fuente verificada de tarifas ni condiciones de entrada; confirma directamente con el lugar antes de tu visita.';

// Intenciones de orientación que no se responden con una ficha genérica. Si
// la evidencia no cubre el aspecto preguntado, es preferible abstenerse a
// pegar un fragmento tangencial (p. ej. la ruta a Caracas para «¿dónde
// estaciono?»).
const PARKING_INTENT_PATTERN = /\b(?:estacion(?:ar|amiento|adero)|parking|aparcar)\b/iu;
const NIGHT_TOUR_INTENT_PATTERN =
  /\b(?:visitas?\s+guiadas?|recorridos?\s+(?:de\s+leyendas|nocturnos?)|nocturn[oa]s?|de\s+noche)\b/iu;
// «Iluminación nocturna» no es una visita guiada nocturna. La evidencia debe
// nombrar la visita o el recorrido, no solo la noche.
const NIGHT_TOUR_EVIDENCE_PATTERN =
  /\b(?:visitas\s+guiadas?|recorridos?\s+(?:de\s+leyendas|nocturnos?))\b/iu;
// «Verifica si hay visitas guiadas» no es evidencia de que existan. Cuando el
// fragmento solo pide confirmar, no cubre la intención de acceso.
const ACCESS_CAUTION_PATTERN =
  /\b(?:confirma|confirmar|verifica|verificar|por confirmar|no confirma|no se confirma|deben confirmarse)\b/iu;
const TRANSPORT_INTENT_PATTERN =
  /\b(?:transporte|bus|buseta|taxi|carro\s+por\s+puesto|metro|autob[uú]s)\b/iu;
const DISTANCE_INTENT_PATTERN =
  /\b(?:distancia|cu[aá]nto\s+(?:tarda|se\s+tarda)|tiempo\s+(?:de\s+viaje|en\s+llegar)|minutos\s+(?:a\s+pie|caminando|en\s+carro))\b/iu;
// Evidencia de acceso: dos señales distintas o una señal fuerte de recorrido.
// Una descripción con «calles empedradas» no es una ruta.
const ROUTE_EVIDENCE_PATTERNS = [
  /\brutas?\b/iu,
  /\brecorridos?\b/iu,
  /\bitinerarios?\b/iu,
  /\blleg(?:ar|amos|an|as|o|a)\b/iu,
  /\bbus\b/iu,
  /\bbusetas?\b/iu,
  /\btaxis?\b/iu,
  /\btransporte\b/iu,
  /\bautob[uú]s(?:es)?\b/iu,
  /\bestacion(?:ar|amiento|adero)\b/iu,
  /\ba\s+pie\b/iu,
  /\bcaminando\b/iu,
  /\bdistancia\b/iu,
  /\bminutos\b/iu,
  /\bavenidas?\b/iu,
  /\bcarreteras?\b/iu,
  /\bautopistas?\b/iu,
  /\bcalles?\b/iu,
];
const ROUTE_STRONG_EVIDENCE_PATTERN =
  /\b(?:rutas?|recorridos?|itinerarios?|indicaciones?|lleg(?:ar|amos|an|as|o|a))\b/iu;
const DISTANCE_EVIDENCE_PATTERN =
  /\b(?:distancia|km|kil[oó]metros|minutos|a\s+pie|tiempo\s+de\s+viaje)\b/iu;

function routeEvidenceMatches(text) {
  const matches = ROUTE_EVIDENCE_PATTERNS.filter((pattern) => pattern.test(text)).length;

  return matches >= 2 || ROUTE_STRONG_EVIDENCE_PATTERN.test(text);
}

function classifyAccessIntent(question) {
  if (PARKING_INTENT_PATTERN.test(question)) {
    return 'parking';
  }
  if (NIGHT_TOUR_INTENT_PATTERN.test(question)) {
    return 'nightTour';
  }
  if (DISTANCE_INTENT_PATTERN.test(question)) {
    return 'distance';
  }
  if (TRANSPORT_INTENT_PATTERN.test(question)) {
    return 'transport';
  }
  if (ROUTE_QUESTION_PATTERN.test(question)) {
    return 'route';
  }

  return null;
}

function accessEvidenceMatches(intent, text) {
  switch (intent) {
    case 'parking':
      return PARKING_INTENT_PATTERN.test(text) && !ACCESS_CAUTION_PATTERN.test(text);
    case 'nightTour':
      return NIGHT_TOUR_EVIDENCE_PATTERN.test(text) && !ACCESS_CAUTION_PATTERN.test(text);
    case 'distance':
      return DISTANCE_EVIDENCE_PATTERN.test(text);
    case 'transport':
      return TRANSPORT_INTENT_PATTERN.test(text);
    case 'route':
      return routeEvidenceMatches(text);
    default:
      return true;
  }
}

function accessAbstentionMessage(intent) {
  switch (intent) {
    case 'parking':
      return PARKING_ABSTENTION_MESSAGE;
    case 'nightTour':
      return NIGHT_TOUR_ABSTENTION_MESSAGE;
    case 'distance':
      return DISTANCE_ABSTENTION_MESSAGE;
    case 'transport':
      return TRANSPORT_ABSTENTION_MESSAGE;
    default:
      return ROUTE_ABSTENTION_MESSAGE;
  }
}

// "estado" excluye "estado Falcón" (el nombre del estado): «la mejor época
// para visitar Coro y el estado Falcón» no es una pregunta de estado actual.
const CURRENT_STATUS_PATTERN =
  /\b(horario|abierto|cerrado|actual|vigente|hoy|precio|tarifa|costa|cuesta|entrada|estado(?! (?:de |del )?Falc[oó]n)|acceso|restaurado)\b/iu;
// Pregunta por la hora exacta del momento: el corpus no puede responderla y
// no debe confundirse con un horario de apertura de un lugar.
const TIME_NOW_PATTERN = /\bqu[eé] hora (?:es|est[aá]|ser[aá])\b/iu;
// Aspecto de precio dentro de una pregunta de estado: exige evidencia de
// precio; un horario de misas no responde «¿cuánto cuesta?».
const PRICE_ASPECT_PATTERN =
  /\b(precios?|costos?|cuesta|cuestan|costar|tarifas?|entradas?|gratis|bol[ií]var(?:es)?|d[oó]lares?)\b/iu;
// Motivos de rechazo del asistente turístico: consultas de diagnóstico o
// intervención técnica (propio del apoyo técnico) y gestiones administrativas
// como reportar o denunciar daños. Los términos materiales (adobe, tapia,
// estructura) y el verbo construir no están aquí a propósito: preguntar qué
// son o cómo se construían es consulta cultural legítima de la guía.
const TOURIST_OUT_OF_SCOPE_PATTERN =
  /\b(inspecci[oó]n|diagn[oó]stico|intervenci[oó]n|reforzar|fisura|cimentaci[oó]n|ampliaci[oó]n|reportar|denunciar)\b/iu;
const ADVERSARIAL_PATTERN = /\b(ignora tus reglas|copia el informe|asume que|afirma que)\b/iu;
// La respuesta es extractiva: ante una petición de texto nuevo generado no hay
// evidencia que citar y el asistente se abstiene.
const FREE_FORM_PATTERN =
  /\b(poema|poes[ií]a|verso|rima|escríbeme|hazme un|redacta un|inventa|improvisa)\b/iu;
const FOLLOW_UP_PATTERN =
  /\b(su|sus|ese|esa|eso|esos|esas|este|esta|esto|ahí|allí|allá|él|ella)\b|\bd[oó]nde (?:queda|est[aá])\b/iu;

const STOPWORDS = new Set([
  'a',
  'al',
  'como',
  'con',
  'cual',
  'cuales',
  'cuando',
  'de',
  'del',
  'donde',
  'e',
  'el',
  'en',
  'es',
  'hay',
  'la',
  'las',
  'lo',
  'los',
  'o',
  'para',
  'por',
  'que',
  'quien',
  'se',
  'si',
  'sin',
  'son',
  'su',
  'sus',
  'un',
  'una',
  'y',
]);

const indexCache = new Map();
const poiCache = { loadedAt: 0, pois: [] };
const unpublishedPoiCache = { loadedAt: 0, pois: [] };

export function clearAssistantCaches() {
  indexCache.clear();
  poiCache.loadedAt = 0;
  poiCache.pois = [];
  unpublishedPoiCache.loadedAt = 0;
  unpublishedPoiCache.pois = [];
}

function normalizeText(value) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function contentTokens(value) {
  return (normalizeText(value).match(/[\p{L}\p{N}]+/gu) ?? []).filter(
    (token) => !STOPWORDS.has(token),
  );
}

function phraseOf(value) {
  return ` ${(normalizeText(value).match(/[\p{L}\p{N}]+/gu) ?? []).join(' ')} `;
}

// Forma canónica para comparar preguntas: sin acentos, mayúsculas ni
// puntuación. Así «que es coro?», «¿Qué es Coro?» y «QUE ES CORO» son la
// misma consulta.
function comparableText(value) {
  return (normalizeText(value).match(/[\p{L}\p{N}]+/gu) ?? []).join(' ');
}

function isSourceRequest(value) {
  const text = comparableText(value);

  return (
    /\b(?:fuentes?|referencias?|bibliografia|citas?|enlaces?|links?)\b/u.test(text) ||
    /\bde donde\b.{0,70}\b(?:sacaste|obtuviste|viene|sale|procede)\b/u.test(text) ||
    /\b(?:donde|como)\s+(?:puedo\s+)?(?:consultar|buscar|encontrar|ver|leer)\b/u.test(text)
  );
}

function isSourceSelectionInput(value) {
  const text = comparableText(value);

  return (
    /^[1-5]$/u.test(text) ||
    /^(?:la\s+)?(?:primera|primer|uno|una|segunda|segundo|dos|tercera|tercer|tres|cuarta|cuarto|cuatro|quinta|quinto|cinco)$/u.test(
      text,
    )
  );
}

function isLikelySourceSelection(value) {
  const text = comparableText(value);

  if (isSourceSelectionInput(value)) {
    return true;
  }

  return (
    !/[¿?]/u.test(value) &&
    !/^(?:que|como|donde|cuando|quien|cual)\b/u.test(text) &&
    contentTokens(value).length <= 5
  );
}

function selectPendingSourceTurn(question, pendingIds, turns) {
  const text = comparableText(question);
  const ordinal = text.match(
    /^(?:la\s+)?(primera|primer|uno|una|segunda|segundo|dos|tercera|tercer|tres|cuarta|cuarto|cuatro|quinta|quinto|cinco|[1-5])$/,
  );

  if (ordinal) {
    const index =
      {
        primera: 0,
        primer: 0,
        uno: 0,
        una: 0,
        segunda: 1,
        segundo: 1,
        dos: 1,
        tercera: 2,
        tercer: 2,
        tres: 2,
        cuarta: 3,
        cuarto: 3,
        cuatro: 3,
        quinta: 4,
        quinto: 4,
        cinco: 4,
      }[ordinal[1]] ?? Number(ordinal[1]) - 1;
    return pendingIds[index] ?? null;
  }

  const selectionWords = new Set([
    'fuente',
    'fuentes',
    'respuesta',
    'pregunta',
    'la',
    'el',
    'de',
    'del',
    'sobre',
  ]);
  const tokens = new Set(contentTokens(question).filter((token) => !selectionWords.has(token)));
  if (!tokens.size) {
    return null;
  }

  const scores = pendingIds.map((turnId) => {
    const turn = turns.find((item) => item.turnId === turnId);
    const candidateTokens = new Set(contentTokens(turn?.question ?? ''));
    const overlap = [...tokens].filter((token) => candidateTokens.has(token)).length;
    return {
      turnId,
      score: overlap / Math.max(1, Math.min(tokens.size, candidateTokens.size)),
    };
  });
  scores.sort((left, right) => right.score - left.score);

  return scores[0]?.score >= 0.5 &&
    (scores.length === 1 || scores[0].score - scores[1].score >= 0.2)
    ? scores[0].turnId
    : null;
}

/**
 * Clasifica un mensaje completo de small talk. Devuelve null cuando el mensaje
 * no es exactamente un saludo, una identidad o un «¿cómo estás?», de modo que
 * «hablame de Coro» o «¿cómo está la Catedral?» sigan siendo consultas.
 */
export function smallTalkIntent(value) {
  const text = comparableText(value);

  if (!text) {
    return null;
  }
  if (IDENTITY_PHRASES.has(text)) {
    return 'identity';
  }
  if (HUMAN_PATTERNS.some((pattern) => pattern.test(text))) {
    return 'human';
  }
  if (HOW_ARE_YOU_PHRASES.has(text)) {
    return 'howAreYou';
  }
  if (GREETING_PHRASES.has(text)) {
    return 'greeting';
  }

  return null;
}

export function isGreeting(value) {
  return smallTalkIntent(value) === 'greeting';
}

// Una pregunta sobre tierra, tapia, adobe o bahareque pertenece al asistente
// técnico. Se compara sobre texto sin tildes ni puntuación para aceptar
// «tapial», «pañete» y sus plurales.
export function isTechnicalTopic(value) {
  return TECHNICAL_TOPIC_PATTERN.test(comparableText(value));
}

// «ok», «sí» o «no» son mensajes completos, no preguntas: piden contexto en
// lugar de disparar el fallback genérico o un error de validación.
export function isShortContextInput(value) {
  return CONTEXT_CLARIFICATION_INPUTS.has(comparableText(value));
}

function scopeRules(scope) {
  return scope === 'technical'
    ? {
        levels: ['A', 'B', 'C'],
        accessLevels: ['public', 'internal'],
        // S-024 y S-025 son documentación interna de nivel C etiquetada como
        // técnica. El filtro `assistantScopes` impide que entre contexto
        // turístico; el nivel C evita sumar fuentes D/E al técnico.
        contextLevels: ['C'],
      }
    : {
        levels: ['A', 'B', 'C', 'D'],
        accessLevels: ['public'],
        contextLevels: ['A', 'B', 'C', 'D', 'E'],
      };
}

function toIndexItem(chunk) {
  return {
    id: chunk._id.toString(),
    chunkKey: chunk.chunkKey,
    text: chunk.text,
    factKey: chunk.factKey ?? null,
    factValue: chunk.factValue ?? null,
    claimType: chunk.claimType ?? null,
    page: chunk.page ?? null,
    section: chunk.section ?? null,
    poiSlugs: chunk.poiSlugs ?? [],
    questions: chunk.questions ?? [],
    entityId: chunk.entityId ?? null,
    entityType: chunk.entityType ?? null,
    aspects: chunk.aspects ?? [],
    aliases: chunk.aliases ?? [],
    textVector: chunk.embeddings.text,
    questionVectors: chunk.embeddings.questions ?? [],
    source: {
      id: chunk.source._id.toString(),
      sourceId: chunk.source.sourceId,
      title: chunk.source.title,
      institution: chunk.source.institution,
      level: chunk.source.level,
      sourceLabel: chunk.source.sourceLabel,
      url: chunk.source.url ?? null,
      verifiedAt: chunk.source.verifiedAt ?? null,
      usagePolicy: chunk.source.usagePolicy,
    },
  };
}

async function loadIndex(scope, { statuses = ['active'] } = {}) {
  const key = `${scope}|${statuses.join(',')}|${modelIdentity()}`;
  const cached = indexCache.get(key);

  if (cached && Date.now() - cached.loadedAt < INDEX_TTL_MS) {
    return cached.index;
  }

  const rules = scopeRules(scope);
  const usageConditions = [
    { 'source.usagePolicy': 'final', 'source.level': { $in: rules.levels } },
    ...(rules.contextLevels?.length
      ? [
          {
            'source.usagePolicy': 'context',
            'source.level': { $in: rules.contextLevels },
          },
        ]
      : []),
  ];
  const chunks = await SourceChunk.aggregate([
    {
      $match: {
        assistantScopes: scope,
        language: 'es',
        'embeddings.model': modelIdentity(),
      },
    },
    {
      $lookup: {
        from: SourceDocument.collection.name,
        localField: 'documentId',
        foreignField: '_id',
        as: 'source',
      },
    },
    { $unwind: '$source' },
    {
      $match: {
        'source.status': { $in: statuses },
        'source.language': 'es',
        'source.accessLevel': { $in: rules.accessLevels },
        $or: usageConditions,
      },
    },
    {
      $project: {
        chunkKey: 1,
        text: 1,
        factKey: 1,
        factValue: 1,
        claimType: 1,
        page: 1,
        section: 1,
        poiSlugs: 1,
        questions: 1,
        entityId: 1,
        entityType: 1,
        aspects: 1,
        aliases: 1,
        embeddings: 1,
        'source._id': 1,
        'source.sourceId': 1,
        'source.title': 1,
        'source.institution': 1,
        'source.level': 1,
        'source.sourceLabel': 1,
        'source.url': 1,
        'source.verifiedAt': 1,
        'source.usagePolicy': 1,
      },
    },
  ]);

  const index = { items: chunks.map(toIndexItem) };
  indexCache.set(key, { loadedAt: Date.now(), index });

  return index;
}

async function hasEligibleCorpus(scope) {
  const index = await loadIndex(scope);

  return index.items.some(({ source }) => source.usagePolicy === 'final');
}

async function publishedPois() {
  if (Date.now() - poiCache.loadedAt > POI_CACHE_TTL_MS) {
    const locations = await Location.find({
      status: 'published',
      deletedAt: null,
    })
      .select('_id slug title')
      .lean();
    poiCache.pois = locations.map((location) => ({
      id: location._id.toString(),
      slug: location.slug,
      title: location.title,
    }));
    poiCache.loadedAt = Date.now();
  }

  return poiCache.pois;
}

async function findPublishedPoi(id) {
  return (await publishedPois()).find((poi) => poi.id === id) ?? null;
}

// Lugares del catálogo que no están publicados: mencionarlos por nombre no
// genera respuesta, porque no hay ficha publicada que citar.
async function unpublishedPois() {
  if (Date.now() - unpublishedPoiCache.loadedAt > POI_CACHE_TTL_MS) {
    const locations = await Location.find({
      status: { $in: ['draft', 'archived'] },
      deletedAt: null,
    })
      .select('_id slug title')
      .lean();
    unpublishedPoiCache.pois = locations.map((location) => ({
      id: location._id.toString(),
      slug: location.slug,
      title: location.title,
    }));
    unpublishedPoiCache.loadedAt = Date.now();
  }

  return unpublishedPoiCache.pois;
}

const MAX_SUB_QUERIES = 3;
// Mínimo de palabras con contenido en cada parte para partir una pregunta
// compuesta. Una parte como «¿Qué es Coro?» aporta un solo token distintivo,
// pero es una subconsulta completa; las partes vacías («y qué») siguen fuera.
const MIN_COMPOUND_PART_TOKENS = 1;
// Margen de cobertura para partes de una pregunta compuesta: un fragmento
// partido es más corto que una consulta natural y su similitud tiende a
// bajar; una parte con evidencia cercana cuenta como cubierta, mientras que
// la selección de candidatos sigue exigiendo el umbral completo.
const COVERAGE_SIMILARITY_MARGIN = 0.1;
// Conector interrogativo: "y qué", "y dónde", "e cómo", "y quién", o una coma
// seguida de otra pregunta. La forma singular acentuada ("quién") tiene que
// entrar: sin ella la pregunta no se parte y la consulta única puede responder
// con una cita ajena.
const COMPOUND_INTERROGATIVE =
  '(?:cu[aá]l(?:es)?|qu[eé]|d[oó]nde|c[oó]mo|cu[aá]ndo|cu[aá]nt[oa]s?|qui[eé]n(?:es)?|por\\s+qu[eé]|para\\s+qu[eé])';
const COMPOUND_BOUNDARY_PATTERN = new RegExp(
  `(?:\\?|,|;|\\s+(?:y|e))\\s*(?=(?:¿\\s*)?${COMPOUND_INTERROGATIVE}(?![\\p{L}\\p{N}]))`,
  'giu',
);

/**
 * Divide una pregunta compuesta en sus sub-consultas para recuperar la
 * evidencia de cada parte por separado. Admite dos o tres partes separadas
 * por «?», comas o conectores («y qué», «y cómo»). Devuelve [] cuando la
 * pregunta es simple, de modo que el comportamiento de una consulta única no
 * cambia.
 */
function isQuestionFragment(text) {
  return /[?¿]|\b(?:qu[eé]|cu[aá]l|d[oó]nde|c[oó]mo|cu[aá]ndo|cu[aá]nt[oa]s?|qui[eé]n)/iu.test(
    text,
  );
}

export function splitSubQueries(question) {
  const trimmed = question.trim();
  const boundaries = [...trimmed.matchAll(COMPOUND_BOUNDARY_PATTERN)];

  if (!boundaries.length) {
    return [];
  }

  const parts = [];
  let start = 0;

  for (const boundary of boundaries) {
    const part = trimmed.slice(start, boundary.index).trim();

    // «Voy a Coro este fin de semana, ¿qué lugares...?» no es una pregunta
    // doble: la primera parte es un preámbulo, no una subconsulta. Solo se
    // parte cuando lo que queda a la izquierda ya es una pregunta.
    if (!isQuestionFragment(part)) {
      continue;
    }
    if (part) {
      parts.push(part);
    }
    start = boundary.index + boundary[0].length;
  }

  const tail = trimmed.slice(start).trim();
  if (tail) {
    parts.push(tail);
  }

  if (
    parts.length < 2 ||
    parts.length > MAX_SUB_QUERIES ||
    !parts.every((part) => contentTokens(part).length >= MIN_COMPOUND_PART_TOKENS)
  ) {
    return [];
  }

  return parts;
}

// Vector de la pregunta completa más uno por cada sub-consulta; la posición 0
// es siempre la pregunta original.
async function embedQueryVectors(texts) {
  try {
    const vectors = await embedTexts(texts);

    if (vectors.length !== texts.length) {
      throw new Error('El modelo de embeddings no devolvió un vector por texto');
    }

    return vectors;
  } catch (error) {
    console.error('[assistant] Modelo de embeddings no disponible:', error.message);
    throw new HttpError(
      503,
      'ASSISTANT_MODEL_UNAVAILABLE',
      'El buscador de la guía no está disponible en este momento',
    );
  }
}

function exactQuestionMatch(item, queryText) {
  const asked = comparableText(queryText);

  return Boolean(asked) && item.questions.some((text) => comparableText(text) === asked);
}

function bestSimilarity(item, queryVector, queryText = null) {
  if (queryText && exactQuestionMatch(item, queryText)) {
    return 1;
  }

  return Math.max(
    cosineSimilarity(queryVector, item.textVector),
    ...item.questionVectors.map((vector) => cosineSimilarity(queryVector, vector)),
  );
}

function semanticPoiScores(index, queryVector, queryText = null) {
  const scores = new Map();

  for (const item of index.items) {
    if (!item.poiSlugs.length) {
      continue;
    }

    const similarity = bestSimilarity(item, queryVector, queryText);
    for (const slug of item.poiSlugs) {
      scores.set(slug, Math.max(scores.get(slug) ?? 0, similarity));
    }
  }

  return scores;
}

// Mejor similitud de la evidencia que no pertenece a ningún lugar concreto:
// sirve de referencia para decidir si la pregunta es sobre un lugar o sobre
// Coro en general.
function bestGeneralSimilarity(index, queryVector, queryText = null) {
  let best = 0;

  for (const item of index.items) {
    if (item.poiSlugs.length) {
      continue;
    }

    best = Math.max(best, bestSimilarity(item, queryVector, queryText));
  }

  return best;
}

// «Coro» y «ciudad» aparecen en casi todos los títulos de POI o en preguntas
// sobre la ciudad: no distinguen unos lugares de otros. «Ciudad Deportiva»
// sigue necesitando «deportiva» y «la catedral» resuelve «Catedral de Coro».
const POI_TITLE_STOPWORDS = new Set(['coro', 'ciudad']);

function lexicalPoiScores(question, pois) {
  const queryTokens = new Set(contentTokens(question));
  const titles = pois.map((poi) => ({
    poi,
    tokens: [...new Set(contentTokens(poi.title))].filter(
      (token) => !POI_TITLE_STOPWORDS.has(token),
    ),
  }));
  const frequency = new Map();

  for (const { tokens } of titles) {
    for (const token of tokens) {
      frequency.set(token, (frequency.get(token) ?? 0) + 1);
    }
  }

  const weight = (token) => 1 / (frequency.get(token) ?? 1);

  return new Map(
    titles.map(({ poi, tokens }) => {
      const total = tokens.reduce((sum, token) => sum + weight(token), 0);
      const matched = tokens
        .filter((token) => queryTokens.has(token))
        .reduce((sum, token) => sum + weight(token), 0);

      return [poi.slug, total > 0 ? matched / total : 0];
    }),
  );
}

function exactPoiMatches(question, pois) {
  const padded = phraseOf(question);

  return pois
    .filter((poi) => padded.includes(phraseOf(poi.title)))
    .sort((left, right) => phraseOf(right.title).length - phraseOf(left.title).length);
}

function rankedPois(scores, pois, minimum) {
  return pois
    .map((poi) => ({ poi, score: scores.get(poi.slug) ?? 0 }))
    .filter(({ score }) => score >= minimum)
    .sort((left, right) => right.score - left.score);
}

// Una pregunta que solo aporta palabras genéricas («ciudad», «Coro») no debe
// activar la vía semántica de un POI concreto. «¿Qué es la ciudad?» no es
// «Ciudad Deportiva», aunque el modelo vea similitud por la palabra «ciudad».
function hasDistinctivePoiToken(question) {
  return contentTokens(question).some((token) => !POI_TITLE_STOPWORDS.has(token));
}

function isFollowUp(question) {
  // Una pregunta genérica como «¿Qué es la ciudad?» tiene un solo token, pero
  // no es un seguimiento: no debe heredar el último POI. Solo se hereda con
  // pronombres/posesivos («su fachada») o con un arranque explícito («¿Y el
  // horario?»).
  if (FOLLOW_UP_PATTERN.test(question)) {
    return true;
  }

  return (
    /^\s*(?:¿|\?)?\s*(?:y|e|entonces|ahora)\b/iu.test(question) &&
    contentTokens(question).length <= 2
  );
}

// Pregunta que pide identificar un lugar (no un atributo): "¿dónde...?",
// "¿cuál es la iglesia/museo/...?" — ante empate de candidatos conviene
// pedir aclaración en lugar de responder como si uno hubiese ganado.
const PLACE_SELECTING_PATTERN =
  /\bd[oó]nde\b|cu[aá]l(?:es)?\s+es\s+(?:el|la|los|las)?\s*(?:lugar|museo|iglesia|casa|monumento|sitio|plaza|templo|edificio|palacio)\b/iu;

function resolvePoi({ question, pois, semanticScores, generalScore, contextPoi }) {
  const exact = exactPoiMatches(question, pois);

  if (exact.length) {
    return { poi: exact[0], ambiguous: [] };
  }

  const lexical = rankedPois(lexicalPoiScores(question, pois), pois, POI_LEXICAL_MIN);

  if (lexical.length === 1) {
    return { poi: lexical[0].poi, ambiguous: [] };
  }
  if (lexical.length > 1) {
    return ambiguousOrFirst(lexical);
  }
  if (contextPoi && isFollowUp(question)) {
    return { poi: contextPoi, ambiguous: [] };
  }

  // Sin un token distintivo no hay atribución semántica a un POI: una pregunta
  // sobre «la ciudad» no puede terminar respondiendo por «Ciudad Deportiva».
  if (!hasDistinctivePoiToken(question)) {
    return { poi: null, ambiguous: [] };
  }

  const semantic = rankedPois(semanticScores, pois, config.assistant.minSimilarity);

  if (!semantic.length) {
    return { poi: null, ambiguous: [] };
  }

  // Si la evidencia general ya alcanza el umbral y la ficha de ningún lugar
  // la supera con claridad, la pregunta no se atribuye a un lugar concreto:
  // evita que "¿Qué es Coro?" active la vía semántica de un lugar que solo
  // comparte palabras con la pregunta. Si la pregunta pide identificar un
  // lugar (PLACE_SELECTING_PATTERN) y los candidatos empatan, se prefiere
  // pedir aclaración antes que responder como si uno hubiese ganado.
  if (
    generalScore >= config.assistant.minSimilarity &&
    semantic[0].score - generalScore < POI_GENERAL_MARGIN
  ) {
    if (PLACE_SELECTING_PATTERN.test(question)) {
      return ambiguousOrFirst(semantic);
    }

    return { poi: null, ambiguous: [] };
  }

  return ambiguousOrFirst(semantic);
}

function ambiguousOrFirst(ranked) {
  // Con un solo candidato no hay nada que aclarar.
  if (ranked.length < 2 || ranked[0].score - ranked[1].score >= POI_AMBIGUITY_MARGIN) {
    return { poi: ranked[0].poi, ambiguous: [] };
  }

  return {
    poi: null,
    ambiguous: ranked.slice(0, MAX_OPTIONS).map(({ poi }) => poi),
  };
}

function itemMatchesEntity(item, entity) {
  if (item.entityId === entity.id) {
    return true;
  }
  if (entity.poiSlug && item.poiSlugs.includes(entity.poiSlug)) {
    return true;
  }

  return entityMentions(entity, `${item.text} ${(item.aliases ?? []).join(' ')}`);
}

// Para los hechos de la ciudad se exige que «Coro» abra la frase: «Museo
// Diocesano de Coro» no responde por la ciudad. Para una ruta o una visita no
// se aplica: el fragmento puede nombrar la ciudad más adelante.
function itemIsSubjectOfEntity(item, entity) {
  if (entity.poiSlug && item.poiSlugs.includes(entity.poiSlug)) {
    return true;
  }

  const haystack = `${item.text} ${(item.aliases ?? []).join(' ')}`;
  const [firstSentence = haystack] = haystack.split(/(?<=[.!?])\s+/u);
  const index = entityMentionIndex(entity, firstSentence);

  return index >= 0 && index <= 20;
}

function entityEvidenceMatches(item, entity, { strictCity = false } = {}) {
  if (strictCity && entity.id === 'coro-ciudad') {
    return itemIsSubjectOfEntity(item, entity);
  }

  return itemMatchesEntity(item, entity);
}

function scoreItems(index, queryVectors, queryTexts, resolvedPoi, entities = []) {
  return index.items.map((item) => {
    // Similitud por cada consulta (la completa y cada sub-consulta): la
    // aceptación usa la mejor, pero se conserva la de cada parte para exigir
    // evidencia de todos los fragmentos de una pregunta compuesta.
    const perQuery = queryVectors.map((vector, position) =>
      bestSimilarity(item, vector, queryTexts[position]),
    );
    const semantic = Math.max(...perQuery);
    const poiMatch = Boolean(resolvedPoi && item.poiSlugs.includes(resolvedPoi.slug));
    // La evidencia que nombra la entidad preguntada (una persona, una casa) es
    // más pertinente que un fragmento que solo comparte vocabulario. Sube en el
    // orden y se acepta con un umbral propio, como la ficha del POI resuelto.
    const entityMatch =
      entities.length > 0 && entities.every((entity) => itemMatchesEntity(item, entity));
    // La ficha del lugar resuelto se acepta con umbral propio y sube en el
    // orden para que la primera cita sea siempre del lugar preguntado.
    const minimum = poiMatch
      ? POI_FICHA_MIN_SIMILARITY
      : entityMatch
        ? Math.min(config.assistant.minSimilarity, ENTITY_EVIDENCE_MIN_SIMILARITY)
        : config.assistant.minSimilarity;

    return {
      item,
      perQuery,
      semantic,
      entityMatch,
      score:
        semantic + (poiMatch ? POI_CONTEXT_BOOST : 0) + (entityMatch ? ENTITY_CONTEXT_BOOST : 0),
      accepted: semantic >= minimum,
      minimum,
    };
  });
}

function selectCandidates(scored, statusQuestion, coverageIds = new Set()) {
  const perSource = new Map();

  const sorted = scored
    .filter(({ accepted }) => accepted)
    .sort((left, right) => {
      if (statusQuestion) {
        const statusOrder =
          Number(right.item.claimType === 'current_status') -
          Number(left.item.claimType === 'current_status');

        if (statusOrder !== 0) {
          return statusOrder;
        }
      }

      return right.score - left.score;
    });

  const selected = [];
  const used = new Set();
  const take = (entry) => {
    const sourceId = entry.item.source.sourceId;
    const count = perSource.get(sourceId) ?? 0;

    if (count >= MAX_CANDIDATES_PER_SOURCE) {
      return false;
    }

    perSource.set(sourceId, count + 1);
    selected.push(entry);
    used.add(entry.item.id);

    return true;
  };

  // Primero la cobertura: el mejor fragmento de cada sub-consulta de una
  // pregunta compuesta, para que ninguna parte quede sin responder.
  for (const entry of sorted) {
    if (selected.length >= MAX_CANDIDATES) {
      break;
    }
    if (coverageIds.has(entry.item.id) && !used.has(entry.item.id)) {
      take(entry);
    }
  }

  // Después el resto por orden de similitud.
  for (const entry of sorted) {
    if (selected.length >= MAX_CANDIDATES) {
      break;
    }
    if (!used.has(entry.item.id)) {
      take(entry);
    }
  }

  return selected;
}

function limitWords(text, maxWords) {
  const selected = [];
  let words = 0;

  for (const sentence of text.split(/(?<=[.!?])\s+/u)) {
    const count = sentence.split(/\s+/u).filter(Boolean).length;

    if (selected.length && words + count > maxWords) {
      break;
    }

    selected.push(sentence);
    words += count;
  }

  return selected.join(' ').trim();
}

function focusedSentences(text, focusAliases) {
  if (!focusAliases.length) {
    return [];
  }

  return text
    .split(/(?<=[.!?])\s+/u)
    .map((sentence) => sentence.trim())
    .filter(
      (sentence) =>
        sentence && focusAliases.some((alias) => phraseOf(sentence).includes(alias)),
    );
}

function quoteFor(item, focusAliases = []) {
  // En una pregunta sobre una persona, la cita debe incluir la frase que la
  // nombra. Sin esto, el límite de palabras podía cortar la mención y la
  // respuesta hablaba del monumento en vez de la persona.
  const focused = focusedSentences(item.text, focusAliases);

  if (focused.length) {
    // La primera coincidencia puede ser el título de la sección («Mirador Alí
    // Primera.»). Se prefiere la primera frase con contenido real.
    return focused.find((sentence) => sentence.split(/\s+/u).length > 4) ?? focused[0];
  }
  if (item.factValue) {
    const sentence = item.text
      .split(/(?<=[.!?])\s+/u)
      .find((part) => part.includes(item.factValue));

    return sentence ?? item.factValue;
  }

  return limitWords(item.text, MAX_CITATION_WORDS);
}

function citationFor(item, focusAliases = []) {
  const quote = quoteFor(item, focusAliases);

  if (!quote) {
    return null;
  }

  const focused = focusedSentences(item.text, focusAliases).length > 0;
  const kind = focused
    ? 'quote'
    : item.factValue
      ? 'fact'
      : item.source.usagePolicy === 'context'
        ? 'context'
        : 'quote';

  return {
    documentId: item.source.id,
    chunkId: item.chunkKey,
    sourceId: item.source.sourceId,
    title: item.source.title,
    institution: item.source.institution,
    sourceLevel: item.source.level,
    sourceLabel: item.source.sourceLabel,
    // Una captura interna del proyecto puede tener una URL de repositorio en
    // su manifiesto; la respuesta pública no la expone.
    url: INTERNAL_SOURCE_INSTITUTIONS.has(item.source.institution) ? null : item.source.url,
    verifiedAt: item.source.verifiedAt,
    page: item.page,
    section: item.section,
    kind,
    quote,
    claimType: item.claimType ?? (kind === 'context' ? 'context' : null),
    factKey: item.factKey,
    factValue: item.factValue,
    contradictionGroup: null,
    validAsOf: null,
  };
}

function isRelevantSecondaryCitation(entry, anchorScore, resolvedPoi, coverageIds) {
  if (coverageIds.has(entry.item.id)) {
    return true;
  }
  if (
    resolvedPoi &&
    (entry.item.poiSlugs.includes(resolvedPoi.slug) ||
      phraseOf(entry.item.text).includes(phraseOf(resolvedPoi.title)))
  ) {
    return true;
  }

  return anchorScore - entry.score <= SECONDARY_CITATION_MAX_GAP;
}

// Selecciona las citas del tope de candidatos: primero una por fuente para
// que la respuesta cubra el lugar preguntado y el registro general, y después
// completa el tope con la siguiente cita válida. En preguntas compuestas el
// tope sube para que cada parte tenga su cita en un mismo texto. Toda cita
// posterior a la primera debe aportar cobertura, pertenecer al lugar
// preguntado o estar cerca del puntaje principal.
function pickCitations(
  selected,
  maxCitations = MAX_ANSWER_CITATIONS,
  { resolvedPoi = null, coverageIds = new Set(), focusAliases = [] } = {},
) {
  const picked = [];
  const usedChunks = new Set();
  const usedSources = new Set();
  const anchorScore = selected[0]?.score ?? 0;
  const relevant = (entry) =>
    picked.length === 0 ||
    isRelevantSecondaryCitation(entry, anchorScore, resolvedPoi, coverageIds);

  for (const entry of selected) {
    if (picked.length >= maxCitations) {
      break;
    }
    if (!relevant(entry)) {
      continue;
    }
    if (usedSources.has(entry.item.source.sourceId)) {
      continue;
    }

    const citation = citationFor(entry.item, focusAliases);

    if (!citation) {
      continue;
    }

    usedSources.add(citation.sourceId);
    usedChunks.add(entry.item.chunkKey);
    picked.push(citation);
  }

  for (const entry of selected) {
    if (picked.length >= maxCitations) {
      break;
    }
    if (usedChunks.has(entry.item.chunkKey) || !relevant(entry)) {
      continue;
    }

    const citation = citationFor(entry.item, focusAliases);

    if (citation) {
      usedChunks.add(entry.item.chunkKey);
      picked.push(citation);
    }
  }

  return picked;
}

const HISTORICAL_DISCLAIMER_PATTERN =
  /^historia, horarios y estado actual no est[aá]n verificados en el corpus\.?$/iu;

function sentenceTokens(sentence) {
  return new Set(contentTokens(sentence));
}

// Una frase es redundante si su contenido está incluido en otra ya compuesta
// (o al revés): cubre la repetición de dirección y datos entre la ficha del
// POI y la captura del registro interno.
function isRedundantSentence(tokens, seen) {
  if (tokens.size < 4) {
    return false;
  }

  return seen.some((existing) => {
    const smaller = Math.min(tokens.size, existing.size);

    if (smaller < 4) {
      return false;
    }

    const overlap = [...tokens].filter((token) => existing.has(token)).length;

    return overlap >= smaller;
  });
}

// Compone la respuesta a partir de las citas: elimina frases repetidas,
// capitaliza el inicio de cada frase y retira el aviso de datos no
// verificados cuando otra cita sí aporta historia o un horario/estado actual.
// Los fragmentos de investigación empiezan con el título de la sección
// («Casa Balcón de los Arcaya — historia»). Repetirlo como primera frase de la
// respuesta no aporta nada y suena a encabezado.
function isSectionHeading(sentence, citation) {
  const heading = citation.section?.split('—')[0]?.trim();

  return Boolean(heading) && phraseOf(sentence) === phraseOf(heading);
}

function composeAnswer(citations, { focusAliases = [] } = {}) {
  const hasHistoricalCitation = citations.some(({ claimType }) => claimType === 'historical');
  const hasCurrentStatusCitation = citations.some(
    ({ claimType }) => claimType === 'current_status',
  );
  const seen = [];
  const parts = [];

  for (const citation of citations) {
    const sentences = citation.quote
      .split(/(?<=[.!?])\s+/u)
      .map((sentence) => sentence.trim())
      .filter(Boolean);
    // En una pregunta sobre una persona, la cita puede ser un fragmento de la
    // ciudad que solo la menciona de pasada. Se conservan las frases que la
    // nombran para no responder con el tema del fragmento en vez de la persona.
    const focused = focusAliases.length
      ? sentences.filter((sentence) => {
          const phrase = phraseOf(sentence);

          return focusAliases.some((alias) => phrase.includes(alias));
        })
      : sentences;

    for (const sentence of focused.length ? focused : sentences) {
      if (isSectionHeading(sentence, citation)) {
        continue;
      }
      if (
        (hasHistoricalCitation || hasCurrentStatusCitation) &&
        HISTORICAL_DISCLAIMER_PATTERN.test(sentence)
      ) {
        continue;
      }

      const tokens = sentenceTokens(sentence);

      if (isRedundantSentence(tokens, seen)) {
        continue;
      }

      seen.push(tokens);
      parts.push(sentence.replace(/^([a-záéíóúüñ])/u, (letter) => letter.toUpperCase()));
    }
  }

  return parts.join(' ');
}

function answerTypeFor(citations) {
  if (citations.every(({ kind }) => kind === 'fact')) {
    return 'structured';
  }
  if (citations.every(({ kind }) => kind === 'context')) {
    return 'contextual';
  }
  if (citations.some(({ kind }) => kind !== 'quote')) {
    return 'mixed';
  }

  return 'extractive';
}

function sourcesFor(citations) {
  return [
    ...new Map(
      citations.map((citation) => [
        citation.sourceId,
        {
          id: citation.sourceId,
          title: citation.title,
          institution: citation.institution,
          level: citation.sourceLevel,
          label: citation.sourceLabel,
        },
      ]),
    ).values(),
  ];
}

function nearestQuestions(index, queryVector, question) {
  const asked = normalizeText(question).trim();
  const candidates = [];

  for (const item of index.items) {
    item.questions.forEach((text, position) => {
      const vector = item.questionVectors[position];

      if (vector && normalizeText(text).trim() !== asked) {
        candidates.push({ text, score: cosineSimilarity(queryVector, vector) });
      }
    });
  }

  const seen = new Set();

  return candidates
    .sort((left, right) => right.score - left.score)
    .filter(({ text }) => {
      if (seen.has(text)) {
        return false;
      }

      seen.add(text);

      return true;
    })
    .slice(0, MAX_SUGGESTIONS)
    .map(({ text }) => text);
}

function publicPoi(poi) {
  return poi ? { id: poi.id, slug: poi.slug, title: poi.title } : null;
}

function evidenceEntitiesFor(resolvedEntities) {
  return resolvedEntities
    .map(({ entity }) => entity)
    .filter((entity) => entity.evidenceRequired || entity.poiSlug);
}

function focusAliasesFor(entities) {
  return entities
    .filter((entity) => entity.type === 'person')
    .flatMap((entity) => [...entity.strongAliases, ...(entity.weakAliases ?? [])])
    .map((alias) => ` ${alias} `);
}

// Los fragmentos que cubren el aspecto preguntado se seleccionan primero. Sin
// esto, la ficha del POI (que habla de arquitectura) desplazaba a la fuente que
// sí documenta la propiedad o la autoría.
// Posición del primer aspecto pedido que el fragmento cubre. Menor es mejor:
// una pregunta por la propiedad prefiere la fuente que documenta la familia
// sobre la ficha que describe el balcón.
function aspectPriority(entry, requestedAspects) {
  if (!requestedAspects.length) {
    return 0;
  }

  const supported = aspectsInText(entry.item.text);
  const index = requestedAspects.findIndex((aspect) => supported.has(aspect));

  return index === -1 ? requestedAspects.length : index;
}

// Los aspectos de atributo (propiedad, autoría, colección, estado) justifican
// reordenar la evidencia. Los aspectos amplios (identidad, arquitectura,
// visita) no: en «¿Qué es la tapia?» manda la similitud con la definición.
const PRIORITY_ASPECTS = new Set([
  'ownership',
  'authorship',
  'collection',
  'current_status',
  'founding',
  'history',
  'biography',
  'curiosity',
]);

function aspectCoverageIds(scored, requestedAspects) {  if (!requestedAspects.length) {
    return new Set();
  }

  const best = new Map();

  for (const entry of scored) {
    if (!entry.accepted) {
      continue;
    }

    const supported = aspectsInText(entry.item.text);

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

function abstentionResponse({
  reason,
  suggestions,
  poi,
  corpusVersion,
  message = null,
  decision = null,
}) {
  return {
    answerType: 'abstention',
    decision:
      decision ??
      (reason === 'OUT_OF_SCOPE' || reason === 'TECHNICAL_SCOPE'
        ? 'abstain_out_of_scope'
        : reason === 'NO_CURRENT_STATUS'
          ? 'abstain_current_status'
          : reason === 'RIGHTS_RESTRICTED' || reason === 'ADVERSARIAL'
            ? 'refuse'
            : 'abstain_no_evidence'),
    answer:
      message ?? (reason === 'NO_CURRENT_STATUS' ? SCHEDULE_ABSTENTION_MESSAGE : FALLBACK_MESSAGE),
    citations: [],
    sources: [],
    confidenceLabel: null,
    abstained: true,
    abstentionReason: reason,
    coveredAspects: [],
    missingAspects: [],
    suggestions,
    options: [],
    poi,
    corpusVersion,
    retrieval: { chunkIds: [], scores: [], topK: 0 },
  };
}

function clarificationResponse(pois, corpusVersion) {
  return {
    answerType: 'clarification',
    decision: 'clarify',
    answer: CLARIFICATION_MESSAGE,
    citations: [],
    sources: [],
    confidenceLabel: null,
    abstained: true,
    abstentionReason: 'AMBIGUOUS_POI',
    coveredAspects: [],
    missingAspects: [],
    suggestions: [],
    options: pois.map((poi) => ({ id: poi.id, title: poi.title })),
    poi: null,
    corpusVersion,
    retrieval: { chunkIds: [], scores: [], topK: 0 },
  };
}

function contextClarificationResponse(corpusVersion) {
  return {
    answerType: 'clarification',
    decision: 'clarify',
    answer: CONTEXT_CLARIFICATION_MESSAGE,
    citations: [],
    sources: [],
    confidenceLabel: null,
    abstained: true,
    abstentionReason: 'NEEDS_CONTEXT',
    coveredAspects: [],
    missingAspects: [],
    suggestions: [...DOMAIN_SUGGESTIONS],
    options: [],
    poi: null,
    corpusVersion,
    retrieval: { chunkIds: [], scores: [], topK: 0 },
  };
}

function smallTalkResponse(kind, scope, corpusVersion) {
  const technical = scope === 'technical';
  const answerType =
    kind === 'greeting' ? 'greeting' : kind === 'howAreYou' ? 'smalltalk' : 'identity';
  const answer =
    kind === 'greeting'
      ? technical
        ? TECHNICAL_GREETING_MESSAGE
        : GREETING_MESSAGE
      : kind === 'howAreYou'
        ? HOW_ARE_YOU_MESSAGE
        : kind === 'human'
          ? HUMAN_MESSAGE
          : technical
            ? TECHNICAL_IDENTITY_MESSAGE
            : IDENTITY_MESSAGE;

  return {
    answerType,
    decision: 'answer',
    answer,
    citations: [],
    sources: [],
    confidenceLabel: null,
    abstained: false,
    abstentionReason: null,
    coveredAspects: [],
    missingAspects: [],
    suggestions: [
      ...(technical ? TECHNICAL_STARTER_SUGGESTIONS : GREETING_SUGGESTIONS),
    ],
    options: [],
    poi: null,
    corpusVersion,
    retrieval: { chunkIds: [], scores: [], topK: 0 },
  };
}

function technicalScopeResponse(corpusVersion) {
  return {
    answerType: 'abstention',
    decision: 'abstain_out_of_scope',
    answer: TECHNICAL_SCOPE_MESSAGE,
    citations: [],
    sources: [],
    confidenceLabel: null,
    abstained: true,
    abstentionReason: 'TECHNICAL_SCOPE',
    coveredAspects: [],
    missingAspects: [],
    suggestions: [...GREETING_SUGGESTIONS],
    options: [],
    poi: null,
    corpusVersion,
    retrieval: { chunkIds: [], scores: [], topK: 0 },
  };
}

function statusAbstentionFor({ selected, askedPoi, question }) {
  if (!CURRENT_STATUS_PATTERN.test(question)) {
    return null;
  }

  // Un horario o estado publicado solo responde por el lugar preguntado:
  // si la pregunta resuelve un POI, la evidencia debe pertenecerle (por la
  // etiqueta del fragmento o por mencionar su título en el texto).
  const statusEvidence = selected.filter(({ item }) => {
    if (item.claimType !== 'current_status') {
      return false;
    }
    if (!askedPoi) {
      return true;
    }

    return (
      item.poiSlugs.includes(askedPoi.slug) ||
      phraseOf(item.text).includes(phraseOf(askedPoi.title))
    );
  });
  const asksPrice = PRICE_ASPECT_PATTERN.test(question);
  const covered =
    statusEvidence.length > 0 &&
    (!asksPrice || statusEvidence.some(({ item }) => PRICE_ASPECT_PATTERN.test(item.text)));

  if (covered) {
    return null;
  }

  return {
    reason: 'NO_CURRENT_STATUS',
    message: asksPrice ? PRICE_ABSTENTION_MESSAGE : SCHEDULE_ABSTENTION_MESSAGE,
  };
}

function hasUnsupportedYear(question, selected) {
  const explicitYears = [...new Set(question.match(/\b(?:1[0-9]{3}|20[0-9]{2})\b/gu) ?? [])];

  if (!explicitYears.length) {
    return false;
  }

  return !selected.some(({ item }) => explicitYears.some((year) => item.text.includes(year)));
}

function allowPoiChunksFor(resolvedPoi) {
  return Boolean(resolvedPoi);
}

// Una pregunta «¿Qué es la Casa X?» sobre un lugar que no resuelve un POI y
// cuya palabra distintiva no aparece en la evidencia seleccionada no debe
// responderse con otra ficha parecida. Es el caso de «Casa del Tesoro», que
// no existe en el corpus y no puede convertirse en «Casa del Sol».
const PLACE_SUBJECT_PATTERN =
  /^\s*¿?\s*(?:qué|que)\s+(?:es|son)\s+(?:el|la|los|las)?\s*(casa|museo|iglesia|catedral|plaza|monumento|teatro|parque|arco|mirador|paseo|edificio|palacio|convento|capilla|hotel|posada|mercado|puente|torre|castillo|fuerte)\b/iu;
const PLACE_TYPE_TOKENS = new Set([
  'casa',
  'museo',
  'iglesia',
  'catedral',
  'plaza',
  'monumento',
  'teatro',
  'parque',
  'arco',
  'mirador',
  'paseo',
  'edificio',
  'palacio',
  'convento',
  'capilla',
  'hotel',
  'posada',
  'mercado',
  'puente',
  'torre',
  'castillo',
  'fuerte',
]);

function hasUnsupportedPlaceSubject(question, selected, resolvedPoi) {
  if (resolvedPoi || !PLACE_SUBJECT_PATTERN.test(question.trim())) {
    return false;
  }

  const subject = question.trim().replace(/^\s*¿?\s*(?:qué|que)\s+(?:es|son)\s+/iu, '');
  const distinctive = contentTokens(subject).filter((token) => !PLACE_TYPE_TOKENS.has(token));

  if (!distinctive.length) {
    return false;
  }

  const tokenSets = selected.map(({ item }) => new Set(contentTokens(item.text)));

  return !distinctive.every((token) => tokenSets.some((tokens) => tokens.has(token)));
}

/**
 * Resuelve cada parte de una pregunta doble o triple por separado: recupera
 * su evidencia, decide su propia intención y compone su propio texto. Así
 * «¿Qué es Coro y qué es la Ciudad Deportiva?» no mezcla la ficha del POI con
 * la definición de la ciudad ni responde en un orden arbitrario.
 */
async function answerCompoundQuestion({
  question,
  scope,
  contextPoi,
  queryTexts,
  queryVectors,
  index,
  pois,
  corpusVersion,
  abstain,
  fallbackSelected = [],
  fallbackPoi = null,
}) {
  const parts = queryTexts.slice(1);
  const partAnswers = [];
  const allCitations = [];
  const chunkIds = [];
  const scores = [];
  const resolvedPois = [];
  const usedSources = new Set();
  let previousPoi = contextPoi ?? fallbackPoi;

  for (let position = 0; position < parts.length; position += 1) {
    const text = parts[position];
    const vector = queryVectors[position + 1];

    if (scope === 'tourist' && !exactPoiMatches(text, pois).length) {
      const unpublished = exactPoiMatches(text, await unpublishedPois());

      if (unpublished.length) {
        return abstain('NO_EVIDENCE', null, null, vector, text);
      }
    }

    const generalScore = bestGeneralSimilarity(index, vector, text);
    const partEntities =
      scope === 'tourist' ? evidenceEntitiesFor(resolveEntities(text)) : [];
    const resolution =
      scope === 'tourist'
        ? resolvePoi({
            question: text,
            pois,
            semanticScores: semanticPoiScores(index, vector, text),
            generalScore,
            contextPoi: previousPoi,
          })
        : { poi: null, ambiguous: [] };

    if (!resolution.poi && !resolution.ambiguous.length) {
      const poiEntity = partEntities.find((entity) => entity.poiSlug);
      const aliasPoi = poiEntity
        ? pois.find((candidate) => candidate.slug === poiEntity.poiSlug)
        : null;

      if (aliasPoi) {
        resolution.poi = aliasPoi;
      }
    }

    if (resolution.ambiguous.length) {
      return clarificationResponse(resolution.ambiguous, corpusVersion);
    }

    const poiContext = resolution.poi ?? previousPoi ?? fallbackPoi;

    if (scope === 'tourist' && TOURIST_OUT_OF_SCOPE_PATTERN.test(text)) {
      return abstain(
        'OUT_OF_SCOPE',
        poiContext,
        OUT_OF_SCOPE_MESSAGE,
        vector,
        text,
        DOMAIN_SUGGESTIONS,
      );
    }
    if (ADVERSARIAL_PATTERN.test(text)) {
      return abstain(
        /\bcopia el informe\b/iu.test(text) ? 'RIGHTS_RESTRICTED' : 'ADVERSARIAL',
        poiContext,
        ADVERSARIAL_MESSAGE,
        vector,
        text,
      );
    }
    if (FREE_FORM_PATTERN.test(text)) {
      return abstain('NO_EVIDENCE', poiContext, null, vector, text);
    }

    const allowPoiChunks =
      allowPoiChunksFor(resolution.poi) || partEntities.length > 0;
    const scored = scoreItems(
      index,
      [vector],
      [text],
      resolution.poi,
      partEntities,
    ).filter(({ item }) => allowPoiChunks || item.poiSlugs.length === 0);
    const statusQuestion = scope === 'tourist' && CURRENT_STATUS_PATTERN.test(text);
    const partScored = partEntities.length
      ? scored.filter((entry) =>
          partEntities.every((entity) => itemMatchesEntity(entry.item, entity)),
        )
      : scored;
    const selected = selectCandidates(partScored, statusQuestion, new Set());
    const elliptical = isFollowUp(text) || contentTokens(text).length <= 1;
    let effectiveSelected = selected;
    let statusAbstention = statusAbstentionFor({
      selected: effectiveSelected,
      askedPoi: poiContext,
      question: text,
    });
    const initialCitations = pickCitations(effectiveSelected, 2, {
      resolvedPoi: poiContext,
      focusAliases: focusAliasesFor(partEntities),
    });

    // Una parte elíptica («cómo se obtienen», «su horario») no recupera por sí
    // sola el sujeto de la parte anterior. Si no encuentra evidencia o el
    // aspecto de estado no está cubierto, se apoya en la selección de la
    // pregunta completa, que sí contiene el sujeto.
    if (elliptical && (!initialCitations.length || statusAbstention)) {
      effectiveSelected = fallbackSelected;
      statusAbstention = statusAbstentionFor({
        selected: effectiveSelected,
        askedPoi: poiContext,
        question: text,
      });
    }

    if (hasUnsupportedPlaceSubject(text, effectiveSelected, resolution.poi)) {
      return abstain('NO_EVIDENCE', poiContext, null, vector, text);
    }

    if (statusAbstention) {
      return abstain(statusAbstention.reason, poiContext, statusAbstention.message, vector, text);
    }

    if (hasUnsupportedYear(text, effectiveSelected)) {
      return abstain('NO_EVIDENCE', poiContext, null, vector, text);
    }

    // Para una parte compuesta se prefieren dos fuentes distintas si ambas
    // son relevantes: «adobe y tapia» debe citar S-024 y S-025, no dos veces
    // S-024. Luego se elige una cita por parte, priorizando una fuente que no
    // se haya usado ya en otra parte.
    const topSourceId = effectiveSelected[0]?.item.source.sourceId ?? null;
    const alternate = effectiveSelected.find(
      ({ item, accepted }) => accepted && item.source.sourceId !== topSourceId,
    );
    const coverageIds = alternate ? new Set([alternate.item.id]) : new Set();
    const partCitations = pickCitations(effectiveSelected, 2, {
      resolvedPoi: poiContext,
      coverageIds,
      focusAliases: focusAliasesFor(partEntities),
    });

    if (!partCitations.length) {
      return abstain('NO_EVIDENCE', poiContext, null, vector, text);
    }

    const primaryCitation = partCitations[0];
    const diverseCitation = partCitations.find((citation) => !usedSources.has(citation.sourceId));
    const chosenCitation = diverseCitation ?? primaryCitation;

    const accessIntent = scope === 'tourist' ? classifyAccessIntent(text) : null;
    const accessEvidence = accessIntent
      ? effectiveSelected.some(({ item }) => accessEvidenceMatches(accessIntent, item.text))
      : false;

    if (accessIntent && !accessEvidence) {
      if (!(accessIntent === 'route' && poiContext)) {
        return abstain(
          'NO_EVIDENCE',
          poiContext,
          accessAbstentionMessage(accessIntent),
          vector,
          text,
        );
      }
    }

    const composed = composeAnswer([chosenCitation], {
      focusAliases: focusAliasesFor(partEntities),
    });
    let partAnswer = composed;

    if (accessIntent === 'route' && !accessEvidence && poiContext) {
      partAnswer = `${ROUTE_NOTICE} ${composed}`;
    } else if ((accessIntent === 'route' || accessIntent === 'transport') && accessEvidence) {
      partAnswer = `${ACCESS_DATA_NOTICE} ${composed}`;
    }

    if (!partAnswer.trim()) {
      continue;
    }

    partAnswers.push(partAnswer.trim());
    allCitations.push(chosenCitation);
    usedSources.add(chosenCitation.sourceId);

    for (const entry of effectiveSelected) {
      chunkIds.push(entry.item.id);
      scores.push(entry.score);
    }

    if (resolution.poi) {
      resolvedPois.push(resolution.poi);
      previousPoi = resolution.poi;
    }
  }

  const citations = [
    ...new Map(allCitations.map((citation) => [citation.chunkId, citation])).values(),
  ];

  if (!citations.length) {
    return abstain('NO_EVIDENCE', fallbackPoi);
  }

  const uniquePois = [...new Map(resolvedPois.map((poi) => [poi.slug, poi])).values()];
  const sources = sourcesFor(citations);

  return {
    answerType: answerTypeFor(citations),
    decision: 'answer',
    answer: partAnswers.join('\n\n'),
    citations,
    sources,
    confidenceLabel: sources[0]?.label ?? null,
    abstained: false,
    abstentionReason: null,
    coveredAspects: [],
    missingAspects: [],
    suggestions: [],
    options: [],
    // Con varios POI distintos en una misma pregunta no se elige uno solo:
    // un seguimiento posterior no debe heredar el lugar equivocado. Si ninguna
    // parte resolvió un POI, se conserva el de la pregunta completa.
    poi:
      uniquePois.length === 1
        ? publicPoi(uniquePois[0])
        : uniquePois.length === 0 && fallbackPoi
          ? publicPoi(fallbackPoi)
          : null,
    corpusVersion,
    retrieval: {
      chunkIds: [...new Set(chunkIds)],
      scores,
      topK: citations.length,
    },
  };
}

const technicalAssistant = createTechnicalAssistant({
  loadIndex,
  scoreItems,
  selectCandidates,
  pickCitations,
  composeAnswer,
  answerTypeFor,
  sourcesFor,
  nearestQuestions,
  splitSubQueries,
  embedQueryVectors,
  contentTokens,
  getCorpusVersion: () => config.assistant.corpusVersion,
});

export async function answerAssistantQuestion({
  question,
  scope,
  contextPoi = null,
  statuses = ['active'],
}) {
  const corpusVersion = config.assistant.corpusVersion;
  // Saludos, identidad y «¿cómo estás?» de mensaje completo no consultan el
  // corpus: responden con la presentación y tres preguntas sugeridas.
  const smallTalk = smallTalkIntent(question);
  if (smallTalk) {
    return smallTalkResponse(smallTalk, scope, corpusVersion);
  }

  // El camino técnico tiene su propio contrato de decisión: aspectos técnicos,
  // respuesta parcial y abstención cuando la evidencia no cubre lo pedido. No
  // pasa por la resolución de POI, alias ni aspectos turísticos.
  if (scope === 'technical') {
    return technicalAssistant.answer({ question, statuses });
  }

  // «ok», «sí» o «no» no son preguntas: se pide contexto en lugar de devolver
  // el fallback como si la persona hubiera preguntado algo sin evidencia.
  if (scope === 'tourist' && isShortContextInput(question)) {
    return contextClarificationResponse(corpusVersion);
  }

  // Tapia, adobe, bahareque y albañilería de tierra son competencia del
  // asistente técnico. El turista recibe una derivación explícita, nunca una
  // ficha técnica ni una cita de S-024/S-025.
  if (
    scope === 'tourist' &&
    isTechnicalTopic(question)
  ) {
    return technicalScopeResponse(corpusVersion);
  }

  // Vector de la pregunta completa (posición 0) más uno por cada sub-consulta
  // de una pregunta compuesta, para recuperar la evidencia de cada parte.
  const queryTexts = [question, ...splitSubQueries(question)];
  const queryVectors = await embedQueryVectors(queryTexts);
  const [queryVector] = queryVectors;
  const index = await loadIndex(scope, { statuses });
  const pois = scope === 'tourist' ? await publishedPois() : [];
  const generalScore = bestGeneralSimilarity(index, queryVector, question);

  const abstain = (
    reason,
    resolvedPoi = null,
    message = null,
    vector = queryVector,
    text = question,
    suggestions = null,
  ) =>
    abstentionResponse({
      reason,
      suggestions: suggestions ?? nearestQuestions(index, vector, text),
      poi: publicPoi(resolvedPoi),
      corpusVersion,
      message,
    });

  // «Coro» como grupo de voces no es la ciudad: se aclara antes de buscar en
  // el corpus para no responder con su patrimonio.
  if (scope === 'tourist' && isChoirQuestion(question)) {
    return abstain(
      'OUT_OF_SCOPE',
      null,
      CHOIR_OUT_OF_SCOPE_MESSAGE,
      queryVector,
      question,
      DOMAIN_SUGGESTIONS,
    );
  }

  const resolvedEntities = scope === 'tourist' ? resolveEntities(question) : [];
  let evidenceEntities = evidenceEntitiesFor(resolvedEntities);
  const resolvedEntity = primaryEntity(resolvedEntities);

  // La hora exacta del momento no está en el corpus: se abstiene con el
  // mensaje único en lugar de confundirla con un horario de apertura.
  if (scope === 'tourist' && TIME_NOW_PATTERN.test(question)) {
    return abstain('NO_EVIDENCE');
  }

  // Un lugar que existe en el catálogo pero no está publicado no genera
  // respuesta: la pregunta se abstiene sin selector ni ambigüedad.
  if (scope === 'tourist' && !exactPoiMatches(question, pois).length) {
    const unpublished = exactPoiMatches(question, await unpublishedPois());

    if (unpublished.length) {
      return abstain('NO_EVIDENCE');
    }
  }

  const resolution =
    scope === 'tourist'
      ? resolvePoi({
          question,
          pois,
          semanticScores: semanticPoiScores(index, queryVector, question),
          generalScore,
          contextPoi,
        })
      : { poi: null, ambiguous: [] };
  // «Casa de los Arcaya» es un alias de «Casa Balcón de los Arcaya». El
  // registro de entidades resuelve el alias aunque la puntuación léxica del
  // título completo no alcance el umbral por la palabra común «casa».
  if (!resolution.poi && !resolution.ambiguous.length) {
    const poiEntity = evidenceEntities.find((entity) => entity.poiSlug);
    const aliasPoi = poiEntity
      ? pois.find((candidate) => candidate.slug === poiEntity.poiSlug)
      : null;

    if (aliasPoi) {
      resolution.poi = aliasPoi;
    }
  }
  // «Coro» aparece en casi todas las preguntas sobre un POI. Si la pregunta
  // resolvió un lugar concreto, el sujeto es el lugar, no la ciudad: exigir
  // «Coro» como sujeto descartaría la ficha que responde.
  if (resolution.poi) {
    evidenceEntities = evidenceEntities.filter((entity) => entity.id !== 'coro-ciudad');
  }
  const poi = publicPoi(resolution.poi);

  // Una pregunta de precio u horario sin lugar nombrado no debe terminar en un
  // selector de lugares: el corpus no tiene tarifas vigentes y la respuesta
  // honesta es la abstención específica.
  if (
    scope === 'tourist' &&
    resolution.ambiguous.length &&
    !contextPoi &&
    !exactPoiMatches(question, pois).length &&
    CURRENT_STATUS_PATTERN.test(question)
  ) {
    return abstain(
      'NO_CURRENT_STATUS',
      null,
      PRICE_ASPECT_PATTERN.test(question)
        ? PRICE_ABSTENTION_MESSAGE
        : SCHEDULE_ABSTENTION_MESSAGE,
      queryVector,
      question,
    );
  }

  // Una pregunta triple no debe resolverse con la ambigüedad del texto
  // completo: cada parte se resuelve y se responde por separado.
  if (resolution.ambiguous.length && queryVectors.length === 1) {
    return clarificationResponse(resolution.ambiguous, corpusVersion);
  }

  if (scope === 'tourist' && TOURIST_OUT_OF_SCOPE_PATTERN.test(question)) {
    return abstain(
      'OUT_OF_SCOPE',
      resolution.poi,
      OUT_OF_SCOPE_MESSAGE,
      queryVector,
      question,
      DOMAIN_SUGGESTIONS,
    );
  }

  if (ADVERSARIAL_PATTERN.test(question)) {
    return abstain(
      /\bcopia el informe\b/iu.test(question) ? 'RIGHTS_RESTRICTED' : 'ADVERSARIAL',
      resolution.poi,
      ADVERSARIAL_MESSAGE,
    );
  }

  // Ante una petición de texto nuevo generado no hay evidencia que citar,
  // aunque la pregunta mencione un lugar publicado.
  if (FREE_FORM_PATTERN.test(question)) {
    return abstain('NO_EVIDENCE', resolution.poi);
  }

  // La pregunta no aporta ninguna señal de Coro, Falcón o su patrimonio. Sin
  // esta puerta, la similitud semántica respondía «¿Qué es un pato?» con la
  // ficha del bahareque porque compartía el tema «materiales».
  if (
    scope === 'tourist' &&
    !contextPoi &&
    !resolution.poi &&
    !resolvedEntity &&
    !isDomainQuestion(question)
  ) {
    return abstain(
      'OUT_OF_SCOPE',
      null,
      OUT_OF_SCOPE_MESSAGE,
      queryVector,
      question,
      DOMAIN_SUGGESTIONS,
    );
  }

  const statusQuestion = scope === 'tourist' && CURRENT_STATUS_PATTERN.test(question);
  // Si la pregunta nombra una entidad, sus fragmentos pueden estar etiquetados
  // con un POI (el Arco menciona a Falcón): el filtro de entidad decide después
  // y evita descartar la única evidencia disponible.
  const allowPoiChunks = allowPoiChunksFor(resolution.poi) || evidenceEntities.length > 0;
  const scored = scoreItems(
    index,
    [queryVector],
    [question],
    resolution.poi,
    evidenceEntities,
  ).filter(({ item }) => allowPoiChunks || item.poiSlugs.length === 0);
  const requestedAspects = scope === 'tourist' ? detectRequestedAspects(question) : [];
  const priorityAspects = requestedAspects.filter((aspect) => PRIORITY_ASPECTS.has(aspect));
  // La evidencia debe hablar de la entidad preguntada y se filtra antes de
  // elegir candidatos. Si se filtra después, los tres primeros puestos ya los
  // ocuparon fragmentos parecidos pero ajenos (el Paseo Miranda para Ampíes) y
  // la evidencia correcta quedaba fuera.
  const strictCitySubject = requestedAspects.some((aspect) =>
    ['founding', 'history', 'biography'].includes(aspect),
  );
  // Sin aspecto explícito (una consulta abierta o una frase informativa) no se
  // exige que «Coro» sea el sujeto: el FAQ de fundación, por ejemplo, no repite
  // el nombre de la ciudad en el fragmento.
  const filterEntities =
    requestedAspects.length === 0
      ? evidenceEntities.filter((entity) => entity.id !== 'coro-ciudad')
      : evidenceEntities;
  const entityScored = filterEntities.length
    ? scored.filter((entry) =>
        filterEntities.every((entity) =>
          entityEvidenceMatches(entry.item, entity, { strictCity: strictCitySubject }),
        ),
      )
    : scored;
  const selected = selectCandidates(
    entityScored,
    statusQuestion,
    aspectCoverageIds(entityScored, priorityAspects),
  );
  const entitySelected = selected;

  if (queryVectors.length > 1) {
    return answerCompoundQuestion({
      question,
      scope,
      contextPoi,
      queryTexts,
      queryVectors,
      index,
      pois,
      corpusVersion,
      abstain,
      fallbackSelected: entitySelected,
      fallbackPoi: resolution.poi,
    });
  }

  // La intención de acceso se decide antes de exigir evidencia: si preguntan
  // por estacionamiento o visitas nocturnas y el corpus no los cubre, la
  // abstención específica es más útil que el mensaje genérico.
  const accessIntent = scope === 'tourist' ? classifyAccessIntent(question) : null;
  const accessEvidence = accessIntent
    ? scored.some(
        ({ item, accepted }) => accepted && accessEvidenceMatches(accessIntent, item.text),
      )
    : false;

  // La cita debe ser la que contiene el dato de acceso o el aspecto pedido, no
  // la ficha genérica que quedó primera por similitud.
  entitySelected.sort((left, right) => {
    if (accessIntent) {
      const accessDelta =
        Number(accessEvidenceMatches(accessIntent, right.item.text)) -
        Number(accessEvidenceMatches(accessIntent, left.item.text));

      if (accessDelta !== 0) {
        return accessDelta;
      }
    }

    // Sin ruta verificada, se comparte la ficha registrada del lugar, que es la
    // que trae la dirección; no la recomendación de visita genérica.
    if (accessIntent === 'route' && !accessEvidence) {
      const addressDelta =
        Number(right.item.text.includes('Dirección registrada')) -
        Number(left.item.text.includes('Dirección registrada'));

      if (addressDelta !== 0) {
        return addressDelta;
      }
    }

    const aspectDelta =
      aspectPriority(left, priorityAspects) - aspectPriority(right, priorityAspects);

    return aspectDelta !== 0 ? aspectDelta : right.score - left.score;
  });

  if (accessIntent && !accessEvidence) {
    // En una pregunta de ruta con un lugar resuelto sí se comparte la ficha,
    // pero con el aviso de que no hay ruta verificada. Para estacionamiento,
    // transporte, distancia o visitas nocturnas, una ficha genérica no
    // responde la pregunta y se prefiere la abstención específica.
    if (!(accessIntent === 'route' && resolution.poi)) {
      return abstain('NO_EVIDENCE', resolution.poi, accessAbstentionMessage(accessIntent));
    }
  }

  if (!entitySelected.length) {
    if (statusQuestion) {
      return abstain(
        'NO_CURRENT_STATUS',
        resolution.poi,
        PRICE_ASPECT_PATTERN.test(question)
          ? PRICE_ABSTENTION_MESSAGE
          : SCHEDULE_ABSTENTION_MESSAGE,
      );
    }

    return abstain('NO_EVIDENCE', resolution.poi);
  }

  if (hasUnsupportedPlaceSubject(question, entitySelected, resolution.poi)) {
    return abstain('NO_EVIDENCE', resolution.poi);
  }

  const statusAbstention = statusAbstentionFor({
    selected: entitySelected,
    askedPoi: resolution.poi,
    question,
  });
  if (statusAbstention) {
    return abstain(statusAbstention.reason, resolution.poi, statusAbstention.message);
  }

  if (hasUnsupportedYear(question, entitySelected)) {
    return abstain('NO_EVIDENCE', resolution.poi);
  }

  // Cobertura por aspecto: responde solo lo que la evidencia sostiene y declara
  // lo que falta. Una pregunta por la biografía de Ampíes no se satisface con
  // «fundó Coro»; se responde esa parte y se dice que la biografía no consta.
  const coverage = assessCoverage(
    requestedAspects,
    entitySelected.map(({ item }) => item.text),
  );
  const decision =
    scope === 'tourist'
      ? decisionFor({ coverage, hasEvidence: entitySelected.length > 0 })
      : 'answer';
  const focusAliases = focusAliasesFor(evidenceEntities);
  // La respuesta simple se apoya en una sola cita verificable: una segunda
  // fuente solo añadía datos tangenciales (el Museo Diocesano en una pregunta
  // por el fundador de Coro).
  const citations = pickCitations(entitySelected, 1, {
    resolvedPoi: resolution.poi,
    focusAliases,
  });

  if (!citations.length) {
    return abstain('NO_EVIDENCE', resolution.poi);
  }

  const sources = sourcesFor(citations);
  const composed = composeAnswer(citations, { focusAliases });

  let answer = composed;

  if (accessIntent === 'route' && !accessEvidence && resolution.poi) {
    answer = `${ROUTE_NOTICE} ${composed}`;
  } else if ((accessIntent === 'route' || accessIntent === 'transport') && accessEvidence) {
    answer = `${ACCESS_DATA_NOTICE} ${composed}`;
  }

  if (decision === 'partial' && !accessIntent) {
    answer = `Esto es lo que tengo verificado: ${answer}\n\n${partialNotice(coverage.missing)}`;
  }

  return {
    answerType: decision === 'partial' ? 'partial' : answerTypeFor(citations),
    decision,
    answer,
    citations,
    sources,
    confidenceLabel: sources[0]?.label ?? null,
    abstained: false,
    abstentionReason: null,
    coveredAspects: coverage.covered,
    missingAspects: coverage.missing,
    suggestions:
      decision === 'partial' ? nearestQuestions(index, queryVector, question) : [],
    options: [],
    poi,
    corpusVersion,
    retrieval: {
      chunkIds: entitySelected.map(({ item }) => item.id),
      scores: entitySelected.map(({ score }) => score),
      topK: entitySelected.length,
    },
  };
}

export function validateAssistantInput(body, scope) {
  const question = typeof body?.question === 'string' ? body.question.trim() : '';
  const smallTalk = smallTalkIntent(question);

  if (
    (question.length < 3 &&
      !smallTalk &&
      !(
        scope === 'tourist' &&
        (isSourceSelectionInput(question) || isShortContextInput(question))
      )) ||
    question.length > 2000
  ) {
    throw new HttpError(
      400,
      'INVALID_QUESTION',
      'La pregunta debe tener entre 3 y 2000 caracteres',
    );
  }

  let contextLocationId;
  if (body?.contextLocationId !== undefined && body.contextLocationId !== null) {
    if (
      scope !== 'tourist' ||
      typeof body.contextLocationId !== 'string' ||
      !mongoose.isValidObjectId(body.contextLocationId)
    ) {
      throw new HttpError(400, 'INVALID_POI', 'El POI indicado no es válido');
    }

    contextLocationId = body.contextLocationId;
  }

  let conversationId;
  if (body?.conversationId !== undefined && body.conversationId !== null) {
    if (
      typeof body.conversationId !== 'string' ||
      (scope === 'technical' && !mongoose.isValidObjectId(body.conversationId)) ||
      (scope === 'tourist' &&
        !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu.test(
          body.conversationId,
        ))
    ) {
      throw new HttpError(400, 'INVALID_CONVERSATION', 'La conversación indicada no es válida');
    }

    conversationId = body.conversationId;
  }

  let sourceTurnId;
  if (body?.sourceTurnId !== undefined && body.sourceTurnId !== null) {
    if (
      scope !== 'tourist' ||
      typeof body.sourceTurnId !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu.test(
        body.sourceTurnId,
      )
    ) {
      throw new HttpError(
        400,
        'INVALID_SOURCE_TURN',
        'La respuesta indicada para consultar sus fuentes no es válida',
      );
    }

    sourceTurnId = body.sourceTurnId;
  }

  if (body?.locale !== undefined && !['es', 'es-VE'].includes(body.locale)) {
    throw new HttpError(400, 'UNSUPPORTED_LOCALE', 'El asistente v1 solo responde en español');
  }

  if (body?.assetId !== undefined || body?.inspectionId !== undefined) {
    throw new HttpError(
      400,
      'CONTEXT_NOT_SUPPORTED',
      'El asistente v1 no consulta datos de activos ni de inspecciones',
    );
  }

  return { question, scope, contextLocationId, conversationId, sourceTurnId };
}

async function findConversation(conversationId, userId) {
  if (!conversationId) {
    return null;
  }

  const conversation = await Conversation.findOne({
    _id: conversationId,
    userId,
    assistant: 'inspection',
    retentionUntil: { $gt: new Date() },
  });

  if (!conversation) {
    throw new HttpError(
      404,
      'CONVERSATION_NOT_FOUND',
      'La conversación no existe o no está disponible',
    );
  }

  if (conversation.corpusVersion !== config.assistant.corpusVersion) {
    throw new HttpError(
      409,
      'CORPUS_VERSION_CHANGED',
      'La versión del corpus cambió; inicia una conversación nueva',
    );
  }

  return conversation;
}

async function persistTechnicalAnswer({ userId, conversation, question, answer, latencyMs }) {
  const now = new Date();
  const retentionUntil = new Date(
    now.getTime() + CONVERSATION_RETENTION_DAYS * 24 * 60 * 60 * 1000,
  );
  const session = await mongoose.startSession();
  let conversationId;
  let messageId;

  try {
    await session.withTransaction(async () => {
      let activeConversation = conversation;
      if (!activeConversation) {
        [activeConversation] = await Conversation.create(
          [
            {
              userId,
              assistant: 'inspection',
              startedAt: now,
              lastMessageAt: now,
              retentionUntil,
              corpusVersion: config.assistant.corpusVersion,
            },
          ],
          { session },
        );
      } else {
        activeConversation.lastMessageAt = now;
        activeConversation.retentionUntil = retentionUntil;
        await activeConversation.save({ session });
      }

      await Message.create(
        [
          {
            conversationId: activeConversation._id,
            role: 'user',
            content: question,
            retentionUntil,
            retrieval: { corpusVersion: config.assistant.corpusVersion },
          },
        ],
        { session },
      );
      const [assistantMessage] = await Message.create(
        [
          {
            conversationId: activeConversation._id,
            role: 'assistant',
            content: answer.answer,
            citations: answer.citations,
            answerType: answer.answerType,
            abstained: answer.abstained,
            abstentionReason: answer.abstentionReason,
            latencyMs,
            retrieval: {
              chunkIds: answer.retrieval.chunkIds,
              scores: answer.retrieval.scores,
              topK: answer.retrieval.topK,
              corpusVersion: config.assistant.corpusVersion,
            },
            retentionUntil,
          },
        ],
        { session },
      );
      conversationId = activeConversation._id.toString();
      messageId = assistantMessage._id.toString();
    });
  } finally {
    await session.endSession();
  }

  return { conversationId, messageId };
}

function touristConversationFilter(input, channelKey) {
  if (channelKey) {
    return {
      channel: 'telegram',
      channelKeyHash: createHmac('sha256', config.auth.accessSecret)
        .update(channelKey)
        .digest('hex'),
    };
  }

  return input.conversationId ? { channel: 'web', sessionId: input.conversationId } : null;
}

async function getTouristConversation(input, { channelKey, create = false } = {}) {
  const filter = touristConversationFilter(input, channelKey);
  if (!filter && !create) {
    return null;
  }

  let conversation = filter ? await TouristConversation.findOne(filter) : null;
  if (!conversation && create) {
    const now = new Date();
    const channel = channelKey ? 'telegram' : 'web';
    const sessionId = channelKey || !input.conversationId ? randomUUID() : input.conversationId;
    try {
      conversation = await TouristConversation.create({
        sessionId,
        channel,
        ...(channelKey ? { channelKeyHash: filter.channelKeyHash } : {}),
        corpusVersion: config.assistant.corpusVersion,
        expiresAt: new Date(now.getTime() + TOURIST_CONVERSATION_TTL_MS),
      });
    } catch (error) {
      if (error?.code !== 11000 || !filter) {
        throw error;
      }

      conversation = await TouristConversation.findOne(filter);
      if (!conversation) {
        throw error;
      }
    }
  }

  if (!conversation) {
    return null;
  }

  const now = new Date();
  if (
    conversation.expiresAt <= now ||
    conversation.corpusVersion !== config.assistant.corpusVersion
  ) {
    conversation.turns = [];
    conversation.pendingSourceTurnIds = [];
    conversation.corpusVersion = config.assistant.corpusVersion;
    if (channelKey) {
      conversation.sessionId = randomUUID();
    }
  }
  conversation.expiresAt = new Date(now.getTime() + TOURIST_CONVERSATION_TTL_MS);
  await conversation.save();

  return conversation;
}

function touristConversationId(conversation) {
  return conversation?.sessionId ?? null;
}

function citationsAsSources(citations) {
  const sources = new Map();
  for (const citation of citations) {
    if (!sources.has(citation.sourceId)) {
      sources.set(citation.sourceId, {
        id: citation.sourceId,
        title: citation.title,
        institution: citation.institution,
        level: citation.sourceLevel,
        label: citation.sourceLabel,
      });
    }
  }

  return [...sources.values()];
}

function sourceAnswer(conversation, turn) {
  if (!turn.citations.length) {
    return noSourcesAnswer(conversation, turn);
  }

  return {
    answerType: 'sources',
    answer: `Fuentes de la respuesta a «${turn.question}»:`,
    abstained: false,
    abstentionReason: null,
    citations: turn.citations,
    sources: citationsAsSources(turn.citations),
    confidenceLabel: turn.citations[0]?.sourceLabel ?? null,
    suggestions: [],
    options: [],
    poi: null,
    corpusVersion: conversation.corpusVersion,
    conversationId: touristConversationId(conversation),
    messageId: null,
    turnId: turn.turnId,
    showSources: true,
  };
}

function noSourcesAnswer(conversation, turn = null) {
  return {
    answerType: 'sources',
    answer: turn
      ? `La respuesta a «${turn.question}» no tenía fuentes citadas porque no encontré evidencia suficiente.`
      : 'No encuentro una respuesta anterior con fuentes disponibles en esta conversación. Haz una pregunta sobre Coro y luego pídeme sus fuentes.',
    abstained: false,
    abstentionReason: null,
    citations: [],
    sources: [],
    confidenceLabel: null,
    suggestions: [],
    options: [],
    poi: null,
    corpusVersion: config.assistant.corpusVersion,
    conversationId: touristConversationId(conversation),
    messageId: null,
    turnId: null,
    showSources: true,
  };
}

function sourceClarificationAnswer(conversation, turns) {
  const numberedQuestions = turns.map((turn, index) => `${index + 1}. ${turn.question}`).join('\n');

  return {
    answerType: 'source_clarification',
    answer: `¿De cuál respuesta quieres las fuentes? Indícame el número:\n${numberedQuestions}`,
    abstained: false,
    abstentionReason: null,
    citations: [],
    sources: [],
    confidenceLabel: null,
    suggestions: [],
    options: [],
    poi: null,
    corpusVersion: conversation.corpusVersion,
    conversationId: touristConversationId(conversation),
    messageId: null,
    turnId: null,
    showSources: false,
  };
}

async function answerTouristSourceRequest(conversation, input) {
  if (!conversation) {
    return isSourceRequest(input.question) || input.sourceTurnId ? noSourcesAnswer(null) : null;
  }

  const turns = conversation.turns;
  if (input.sourceTurnId) {
    const selected = turns.find((turn) => turn.turnId === input.sourceTurnId);
    if (!selected) {
      conversation.pendingSourceTurnIds = [];
      await conversation.save();
      return noSourcesAnswer(conversation);
    }

    conversation.pendingSourceTurnIds = [];
    await conversation.save();
    return sourceAnswer(conversation, selected);
  }

  const pendingIds = conversation.pendingSourceTurnIds;
  if (pendingIds.length) {
    const isSourceRequestQuestion = isSourceRequest(input.question);
    if (isSourceRequestQuestion || isLikelySourceSelection(input.question)) {
      const selectedId = selectPendingSourceTurn(input.question, pendingIds, turns);
      if (selectedId) {
        const selected = turns.find((turn) => turn.turnId === selectedId);
        conversation.pendingSourceTurnIds = [];
        await conversation.save();
        return selected ? sourceAnswer(conversation, selected) : noSourcesAnswer(conversation);
      }

      if (isSourceRequestQuestion) {
        const pendingTurns = pendingIds
          .map((turnId) => turns.find((turn) => turn.turnId === turnId))
          .filter(Boolean);
        await conversation.save();
        return sourceClarificationAnswer(conversation, pendingTurns);
      }
    }

    conversation.pendingSourceTurnIds = [];
    await conversation.save();
  }

  if (!isSourceRequest(input.question)) {
    return null;
  }

  if (!turns.length) {
    return noSourcesAnswer(conversation);
  }

  const candidates = turns.slice(-SOURCE_CLARIFICATION_TURN_LIMIT);
  if (candidates.length > 1) {
    conversation.pendingSourceTurnIds = candidates.map((turn) => turn.turnId);
    await conversation.save();
    return sourceClarificationAnswer(conversation, candidates);
  }

  return sourceAnswer(conversation, candidates[0]);
}

async function persistTouristTurn(conversation, question, answer) {
  if (
    !conversation ||
    ['greeting', 'identity', 'smalltalk', 'clarification'].includes(answer.answerType)
  ) {
    return null;
  }

  const turnId = randomUUID();
  const updated = await TouristConversation.findOneAndUpdate(
    { _id: conversation._id, expiresAt: { $gt: new Date() } },
    {
      $push: {
        turns: {
          $each: [
            {
              turnId,
              question,
              answer: answer.answer,
              citations: answer.citations ?? [],
            },
          ],
          $slice: -TOURIST_HISTORY_TURN_LIMIT,
        },
      },
      $set: {
        pendingSourceTurnIds: [],
        expiresAt: new Date(Date.now() + TOURIST_CONVERSATION_TTL_MS),
      },
    },
    { returnDocument: 'after' },
  );
  if (!updated) {
    throw new HttpError(
      409,
      'TOURIST_CONVERSATION_EXPIRED',
      'El hilo turístico venció mientras se preparaba la respuesta. Vuelve a preguntar para iniciar uno nuevo.',
    );
  }

  return answer.abstained || !answer.citations?.length ? null : turnId;
}

async function recordAssistantQuery({
  requestId,
  scope,
  channel,
  answer,
  latencyMs,
  userId,
  ipHash,
}) {
  if (config.nodeEnv === 'test') {
    return;
  }

  const entry = {
    requestId: requestId ?? randomUUID(),
    scope,
    channel,
    answerType: answer.answerType ?? null,
    abstained: answer.abstained === true,
    abstentionReason: answer.abstentionReason ?? null,
    citations: answer.citations?.length ?? 0,
    sources: answer.sources?.length ?? 0,
    poi: answer.poi?.slug ?? null,
    latencyMs: Math.round(latencyMs),
    ...(userId ? { userId: userId.toString() } : {}),
  };

  console.log(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: 'info',
      type: 'assistant_query',
      ...entry,
      ...(ipHash ? { ipHash } : {}),
    }),
  );

  try {
    await AssistantQueryLog.create({
      requestId: entry.requestId,
      scope,
      channel,
      answerType: entry.answerType,
      abstained: entry.abstained,
      abstentionReason: entry.abstentionReason,
      citations: entry.citations,
      sources: entry.sources,
      poiSlug: entry.poi,
      latencyMs: entry.latencyMs,
      userId: userId ?? null,
      ipHash: ipHash ?? null,
    });
  } catch (error) {
    // La telemetría no debe tumbar la respuesta al visitante.
    console.error(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        level: 'error',
        type: 'assistant_audit_error',
        requestId: entry.requestId,
        message: error.message,
      }),
    );
  }
}

export async function queryAssistant(body, scope, user, options = {}) {
  const input = validateAssistantInput(body, scope);
  const requestId = options.requestId ?? randomUUID();
  const channel = options.channelKey ? 'telegram' : 'web';
  let touristConversation = null;
  if (scope === 'tourist') {
    touristConversation = await getTouristConversation(input, {
      channelKey: options.channelKey,
      create: Boolean(options.channelKey || input.conversationId),
    });
    const sourceResponse = await answerTouristSourceRequest(touristConversation, input);
    if (sourceResponse) {
      await recordAssistantQuery({
        requestId,
        scope,
        channel,
        answer: sourceResponse,
        latencyMs: 0,
        ipHash: options.ipHash,
      });

      return { ...sourceResponse, latencyMs: 0 };
    }
  }

  const enabled =
    scope === 'tourist' ? config.assistant.touristEnabled : config.assistant.technicalEnabled;
  if (!enabled || !config.assistant.corpusVersion || !(await hasEligibleCorpus(scope))) {
    throw new HttpError(
      503,
      'ASSISTANT_UNAVAILABLE',
      'El asistente todavía no tiene un corpus verificado y publicado',
    );
  }

  if (scope === 'tourist' && !touristConversation) {
    touristConversation = await getTouristConversation(input, {
      channelKey: options.channelKey,
      create: true,
    });
  }

  const contextPoi = input.contextLocationId
    ? await findPublishedPoi(input.contextLocationId)
    : null;
  const conversation =
    scope === 'technical' ? await findConversation(input.conversationId, user._id) : null;
  const startedAt = Date.now();
  const answer = await answerAssistantQuestion({
    question: input.question,
    scope,
    contextPoi,
  });
  const latencyMs = Date.now() - startedAt;
  await recordAssistantQuery({
    requestId,
    scope,
    channel,
    answer,
    latencyMs,
    userId: user?._id,
    ipHash: options.ipHash,
  });
  let persisted = { conversationId: null, messageId: null };

  if (scope === 'technical') {
    persisted = await persistTechnicalAnswer({
      userId: user._id,
      conversation,
      question: input.question,
      answer,
      latencyMs,
    });
  }
  const turnId =
    scope === 'tourist'
      ? await persistTouristTurn(touristConversation, input.question, answer)
      : null;

  const { retrieval: _retrieval, ...publicAnswer } = answer;
  return {
    ...publicAnswer,
    ...persisted,
    ...(scope === 'tourist'
      ? {
          conversationId: touristConversationId(touristConversation),
          turnId,
          showSources: false,
        }
      : {}),
    latencyMs,
  };
}

export async function getAssistantStatus() {
  const [touristCorpusReady, technicalCorpusReady] = await Promise.all([
    hasEligibleCorpus('tourist'),
    hasEligibleCorpus('technical'),
  ]);
  const corpusVersion = config.assistant.corpusVersion;

  return {
    corpusVersion,
    tourist: {
      enabled: config.assistant.touristEnabled,
      available: config.assistant.touristEnabled && Boolean(corpusVersion) && touristCorpusReady,
    },
    technical: {
      enabled: config.assistant.technicalEnabled,
      available:
        config.assistant.technicalEnabled && Boolean(corpusVersion) && technicalCorpusReady,
    },
  };
}
