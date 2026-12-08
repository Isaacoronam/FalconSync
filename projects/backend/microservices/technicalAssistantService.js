// Asistente técnico de FalconSync.
//
// Este módulo es el camino propio de Chivito técnico. No resuelve POI, no usa
// alias turísticos y no comparte los aspectos del turista: recupera únicamente
// fragmentos con `assistantScopes: technical`, mide la cobertura de aspectos
// técnicos y decide entre responder, responder de forma parcial o abstenerse.
//
// La recuperación, la selección de candidatos y la composición de citas se
// inyectan desde `assistantService.js`. Así el camino técnico queda aislado
// sin duplicar el motor de citas ni romper el flujo turístico existente.

import {
  assessTechnicalCoverage,
  detectTechnicalAspects,
  technicalAspectCoverageIds,
  technicalAspectsInText,
  technicalDecisionFor,
  technicalPartialNotice,
} from './technicalAnswerability.js';

export const TECHNICAL_ABSTENTION_MESSAGE =
  'No tengo documentación técnica verificada sobre ese aspecto. Puedo ayudarte con adobe, tapia, bahareque, humedad, durabilidad y conservación de muros de tierra.';

export const TECHNICAL_COMPARISON_ABSTENTION_MESSAGE =
  'No tengo documentación técnica verificada para comparar esas dos técnicas. Puedo comparar adobe, tapia y bahareque con las fuentes disponibles.';

export const TECHNICAL_PARTIAL_PREFIX = 'Esto es lo que tengo verificado:';

export const TECHNICAL_STARTER_SUGGESTIONS = Object.freeze([
  '¿Qué es el adobe?',
  '¿Cómo se construye un muro de tapial?',
  '¿Cómo se protege un muro de tierra de la humedad?',
]);

// Términos que el corpus técnico puede comparar con evidencia. La comparación
// no se inventa: se recupera la definición documentada de cada término.
const TECHNICAL_TERMS = Object.freeze([
  {
    id: 'adobe',
    aliases: ['adobe', 'adobes'],
    query: '¿Qué es el adobe?',
  },
  {
    id: 'tapia',
    aliases: ['tapia', 'tapial', 'tapiales'],
    query: '¿Qué es la tapia?',
  },
  {
    id: 'bahareque',
    aliases: ['bahareque', 'bajareque'],
    query: '¿Qué es el bahareque?',
  },
]);

const COMPARISON_PATTERN = /\b(?:diferencia\w*|comparar|comparacion\w*|versus)\b/u;

// Una pregunta con dos aspectos («qué es y cuánto tarda en curar») diluye su
// vector completo: cada fragmento relevante queda por debajo del umbral global.
// Un fragmento que cubre el aspecto pedido se acepta con un umbral propio, igual
// que la ficha del POI en turismo. La cobertura sigue exigiendo el dato.
const TECHNICAL_ASPECT_MIN_SIMILARITY = 0.2;

function normalize(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/gu, '')
    .toLowerCase();
}

function mentionsAlias(text, alias) {
  return new RegExp(`\\b${alias}\\b`, 'u').test(text);
}

/**
 * Devuelve dos consultas de definición cuando la pregunta compara dos técnicas
 * documentadas. Devuelve null si no es una comparación o si alguno de los
 * términos no está cubierto por el corpus técnico.
 */
export function technicalComparisonQueries(question) {
  const text = normalize(question);

  if (!COMPARISON_PATTERN.test(text)) {
    return null;
  }

  // Una comparación de precio, humedad o durabilidad no se responde con las
  // definiciones de las técnicas: primero manda el aspecto específico.
  const aspects = detectTechnicalAspects(question);

  if (aspects.some((aspect) => !['comparison', 'definition'].includes(aspect))) {
    return null;
  }

  const found = TECHNICAL_TERMS.filter((term) =>
    term.aliases.some((alias) => mentionsAlias(text, alias)),
  );

  return found.length === 2 ? found.map(({ query }) => query) : null;
}

const TECHNICAL_SUBJECT_GROUPS = Object.freeze([
  { aliases: ['adobe', 'adobes'] },
  { aliases: ['tapia', 'tapias', 'tapial', 'tapiales'] },
  { aliases: ['bahareque', 'bahareques', 'bajareque', 'bajareques'] },
  { aliases: ['barro', 'barros'] },
  { aliases: ['tierra', 'tierras'] },
  { aliases: ['arcilla', 'arcillas'] },
  { aliases: ['muro', 'muros', 'pared', 'paredes'] },
  { aliases: ['humedad', 'humedades', 'agua', 'aguas', 'lluvia', 'lluvias'] },
  { aliases: ['sismo', 'sismos', 'terremoto', 'terremotos', 'antisismico', 'sismico', 'sismica'] },
  { aliases: ['curado', 'curados', 'cura', 'curar', 'secado', 'secar'] },
  { aliases: ['encofrado', 'encofrados', 'molde', 'moldes'] },
  { aliases: ['cal'] },
  { aliases: ['paja'] },
  { aliases: ['arena'] },
  { aliases: ['mantenimiento'] },
]);

function evidencePhrase(evidenceTexts) {
  return ` ${normalize(evidenceTexts.join(' '))
    .replace(/[^a-z0-9]+/gu, ' ')
    .trim()} `;
}

// Sujeto de una pregunta de definición: «¿Qué es el barro?» → «barro».
const DEFINITION_QUESTION_PATTERN =
  /^\s*(?:¿|\?)?\s*(?:que es|que son|definicion(?: de)?|en que consiste|de que se trata|hablame de|cuentame(?: sobre)?)\s+(?:(?:el|la|los|las|un|una|unos|unas)\s+)?(.+?)(?:\s+(?:y|e)\s+|[,;?]|$)/u;

// Una definición empieza por su sujeto: «El adobe es…», «La técnica del tapial
// consiste en…». El sujeto se limita a cinco palabras para no confundir una
// oración causal («Para garantizar… es importante…») con una definición.
const DEFINITION_SENTENCE_PATTERN =
  /^\s*(?:(?:el|la|los|las|un|una|unos|unas)\s+)?([\p{L}\p{N}]+(?:\s+[\p{L}\p{N}]+){0,4}?)\s+(?:es|son|consiste en|se conoce|se define|se trata de|incorpora|se basa en|tiene)\b/u;

const DEFINITION_ALIASES = new Map([
  ['adobe', ['adobe', 'adobes']],
  ['tapia', ['tapia', 'tapias', 'tapial', 'tapiales']],
  ['tapial', ['tapia', 'tapias', 'tapial', 'tapiales']],
  ['bahareque', ['bahareque', 'bahareques', 'bajareque', 'bajareques']],
  ['bajareque', ['bahareque', 'bahareques', 'bajareque', 'bajareques']],
  ['barro', ['barro', 'barros']],
  ['tierra', ['tierra', 'tierras']],
  ['arcilla', ['arcilla', 'arcillas']],
  ['muro', ['muro', 'muros', 'pared', 'paredes']],
  ['humedad', ['humedad', 'humedades']],
]);

function definitionHeadTerm(question) {
  const match = normalize(question).match(DEFINITION_QUESTION_PATTERN);

  return match?.[1]?.trim() ?? null;
}

function definitionAliasesFor(term) {
  const words = term
    .split(/\s+/u)
    .filter(
      (word) => !['de', 'del', 'el', 'la', 'los', 'las', 'un', 'una', 'y', 'o'].includes(word),
    );

  return [...new Set(words.flatMap((word) => DEFINITION_ALIASES.get(word) ?? [word]))];
}

/**
 * Para una pregunta de definición, exige que la evidencia tenga una frase cuyo
 * sujeto sea el término preguntado. No basta con que el término aparezca en
 * cualquier parte: «¿Qué es el barro?» no se responde con «El bahareque es
 * barro…».
 */
function definitionSubjectMatches(question, evidenceTexts) {
  const term = definitionHeadTerm(question);

  if (!term) {
    return true;
  }

  const aliases = definitionAliasesFor(term);
  const sentences = evidenceTexts
    .flatMap((text) => text.split(/(?<=[.!?])\s+/u))
    .map((sentence) => normalize(sentence));

  return sentences.some((sentence) => {
    const subject = sentence.match(DEFINITION_SENTENCE_PATTERN)?.[1]?.trim();

    return Boolean(subject) && aliases.some((alias) => subject.includes(alias));
  });
}

function technicalSuggestions({ index, vector, question, nearestQuestions }) {
  const nearest = index && vector ? nearestQuestions(index, vector, question) : [];
  const merged = [...new Set([...nearest, ...TECHNICAL_STARTER_SUGGESTIONS])];

  return merged.slice(0, 3);
}

function abstentionResponse({
  corpusVersion,
  missingAspects = [],
  message = TECHNICAL_ABSTENTION_MESSAGE,
  suggestions,
}) {
  return {
    answerType: 'abstention',
    decision: 'abstain_no_evidence',
    answer: message,
    citations: [],
    sources: [],
    confidenceLabel: null,
    abstained: true,
    abstentionReason: 'NO_EVIDENCE',
    coveredAspects: [],
    missingAspects,
    suggestions,
    options: [],
    poi: null,
    corpusVersion,
    retrieval: { chunkIds: [], scores: [], topK: 0 },
  };
}

function evidenceTextsFor(selected, citations) {
  const citationKeys = new Set(citations.map(({ chunkId }) => chunkId));
  const texts = selected
    .filter(({ item }) => citationKeys.has(item.chunkKey))
    .map(({ item }) => item.text);

  return texts.length ? texts : citations.map(({ quote }) => quote);
}

function dedupeCitations(citations) {
  return [...new Map(citations.map((citation) => [citation.chunkId, citation])).values()];
}

/**
 * Crea el asistente técnico con las funciones de recuperación del motor
 * principal. El contrato de las dependencias es deliberadamente pequeño para
 * poder probar la política técnica con dobles.
 */
export function createTechnicalAssistant({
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
  getCorpusVersion,
}) {
  async function answer({ question, statuses = ['active'] }) {
    const corpusVersion = getCorpusVersion();
    const index = await loadIndex('technical', { statuses });

    if (!index.items.length) {
      return abstentionResponse({
        corpusVersion,
        suggestions: [...TECHNICAL_STARTER_SUGGESTIONS],
      });
    }

    const comparisonQueries = technicalComparisonQueries(question);
    const wantsComparison = COMPARISON_PATTERN.test(normalize(question));
    const comparisonAspects = wantsComparison ? detectTechnicalAspects(question) : [];
    const comparisonOnly =
      wantsComparison &&
      comparisonAspects.every(
        (aspect) => aspect === 'comparison' || aspect === 'definition',
      );

    // Una comparación pura con un término que el corpus no documenta no se
    // resuelve con la comparación de otras dos técnicas que aparezcan en el
    // fragmento. Si hay otro aspecto (precio, humedad), manda ese aspecto.
    if (comparisonOnly && !comparisonQueries) {
      return abstentionResponse({
        corpusVersion,
        missingAspects: ['comparison'],
        message: TECHNICAL_COMPARISON_ABSTENTION_MESSAGE,
        suggestions: technicalSuggestions({
          index,
          vector: null,
          question,
          nearestQuestions,
        }),
      });
    }

    const subQueries = comparisonQueries ? [] : splitSubQueries(question);
    const partTexts = comparisonQueries ?? (subQueries.length ? subQueries : [question]);
    const queryTexts = comparisonQueries ?? [question, ...subQueries];

    const queryVectors = await embedQueryVectors(queryTexts);

    const partVectors = comparisonQueries
      ? queryVectors
      : subQueries.length
        ? queryVectors.slice(1)
        : [queryVectors[0]];

    const results = [];
    const usedChunks = new Set();

    for (let position = 0; position < partTexts.length; position += 1) {
      const text = partTexts[position];
      const vector = partVectors[position];
      const requestedAspects = comparisonQueries
        ? ['definition']
        : detectTechnicalAspects(text);
      const scored = scoreItems(index, [vector], [text]).map((entry) => {
        const coversRequestedAspect =
          requestedAspects.length > 0 &&
          requestedAspects.some((aspect) =>
            technicalAspectsInText(entry.item.text).has(aspect),
          );

        return {
          ...entry,
          accepted:
            entry.accepted ||
            (coversRequestedAspect && entry.semantic >= TECHNICAL_ASPECT_MIN_SIMILARITY),
        };
      });
      // Si la pregunta nombra una técnica concreta, la evidencia debe nombrarla
      // a ella (o a un alias del mismo grupo). Así una pregunta por el adobe no
      // se responde con la definición del bahareque solo porque comparten la
      // plantilla «¿Qué es...?».
      const partTokens = contentTokens(text);
      const subjectGroups = TECHNICAL_SUBJECT_GROUPS.filter(({ aliases }) =>
        aliases.some((alias) => partTokens.includes(alias)),
      );
      const subjectScored = subjectGroups.length
        ? scored.filter(({ item }) => {
            // Las preguntas curadas del fragmento también identifican su tema:
            // la mezcla de adobe no repite «adobe» en el texto, pero su pregunta
            // curada sí lo nombra.
            const evidence = evidencePhrase([item.text, ...(item.questions ?? [])]);

            return subjectGroups.some(({ aliases }) =>
              aliases.some((alias) => evidence.includes(` ${alias} `)),
            );
          })
        : scored;
      // Para una definición, el fragmento debe tener una frase cuyo sujeto sea
      // el término preguntado. Los fragmentos que cubren otros aspectos (por
      // ejemplo, el curado) no se filtran: una pregunta compuesta los necesita.
      const definitionScored = requestedAspects.includes('definition')
        ? subjectScored.filter(({ item }) => {
            if (!technicalAspectsInText(item.text).has('definition')) {
              return true;
            }

            return definitionSubjectMatches(text, [item.text]);
          })
        : subjectScored;
      const coverageIds = technicalAspectCoverageIds(definitionScored, requestedAspects);
      const selected = selectCandidates(definitionScored, false, coverageIds);
      const maxCitations = requestedAspects.length > 1 ? 2 : 1;
      const citations = pickCitations(selected, maxCitations, { coverageIds });

      if (!citations.length) {
        return abstentionResponse({
          corpusVersion,
          missingAspects: requestedAspects,
          suggestions: technicalSuggestions({
            index,
            vector: queryVectors[0],
            question,
            nearestQuestions,
          }),
        });
      }

      const fresh = citations.filter(({ chunkId }) => !usedChunks.has(chunkId));
      const chosen = fresh.length ? fresh : [citations[0]];

      for (const citation of chosen) {
        usedChunks.add(citation.chunkId);
      }

      const evidenceTexts = evidenceTextsFor(selected, chosen);
      const coverage = assessTechnicalCoverage(requestedAspects, evidenceTexts);

      if (
        requestedAspects.includes('definition') &&
        !definitionSubjectMatches(text, evidenceTexts)
      ) {
        return abstentionResponse({
          corpusVersion,
          missingAspects: requestedAspects,
          suggestions: technicalSuggestions({
            index,
            vector: queryVectors[0],
            question,
            nearestQuestions,
          }),
        });
      }

      results.push({ citations: chosen, coverage, evidenceTexts, selected });
    }

    const citations = dedupeCitations(results.flatMap(({ citations: part }) => part));
    const requestedAspects = [
      ...new Set(results.flatMap(({ coverage }) => coverage.requested)),
    ];
    const coverage = assessTechnicalCoverage(
      requestedAspects,
      results.flatMap(({ evidenceTexts }) => evidenceTexts),
    );
    const decision = comparisonQueries
      ? 'answer'
      : technicalDecisionFor({ coverage, hasEvidence: citations.length > 0 });

    if (decision === 'abstain_no_evidence') {
      return abstentionResponse({
        corpusVersion,
        missingAspects: coverage.missing,
        suggestions: technicalSuggestions({
          index,
          vector: queryVectors[0],
          question,
          nearestQuestions,
        }),
      });
    }

    const sources = sourcesFor(citations);
    const composed = composeAnswer(citations);
    const answerText =
      decision === 'partial'
        ? `${TECHNICAL_PARTIAL_PREFIX} ${composed}\n\n${technicalPartialNotice(coverage.missing)}`
        : composed;

    const citedChunkKeys = new Set(citations.map(({ chunkId }) => chunkId));
    const citedEntries = results
      .flatMap(({ selected }) => selected)
      .filter(({ item }) => citedChunkKeys.has(item.chunkKey));

    return {
      answerType: decision === 'partial' ? 'partial' : answerTypeFor(citations),
      decision,
      answer: answerText,
      citations,
      sources,
      confidenceLabel: sources[0]?.label ?? null,
      abstained: false,
      abstentionReason: null,
      coveredAspects: coverage.covered,
      missingAspects: coverage.missing,
      suggestions:
        decision === 'partial'
          ? technicalSuggestions({
              index,
              vector: queryVectors[0],
              question,
              nearestQuestions,
            })
          : [],
      options: [],
      poi: null,
      corpusVersion,
      retrieval: {
        chunkIds: [...new Set(citedEntries.map(({ item }) => item.id))],
        scores: citedEntries.map(({ score }) => score),
        topK: citations.length,
      },
    };
  }

  return { answer };
}
