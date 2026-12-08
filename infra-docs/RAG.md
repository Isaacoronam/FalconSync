# RAG.md — Asistentes y corpus de FalconSync

## 1. Qué hace

FalconSync usa recuperación aumentada por generación (RAG) para responder sobre patrimonio,
lugares y visitas con **evidencia verificable**. No hay generación libre ni proveedor externo
en v1: el sistema recupera fragmentos autorizados y compone una respuesta extractiva con
citas. Si no hay evidencia suficiente, se abstiene.

Hay dos asistentes:

| Asistente | Audiencia | Estado |
|---|---|---|
| Turístico (Chivito) | Visitantes y usuarios | Disponible si el corpus está ingerido y `RAG_TOURIST_ENABLED=true`. |
| Técnico (Chivito técnico) | Historiadores, inspectores y administradores | Disponible con `assistant.inspection` si `RAG_TECHNICAL_ENABLED=true` y el corpus técnico está ingerido. |

El modo técnico se presenta como «Chivito técnico» y no usa el avatar turístico. El chat es
HTTP/RAG, sin WebSocket ni LLM externo. En la web se abre con la capacidad
`assistant.inspection`. En Telegram, `/tecnico` exige una cuenta vinculada con esa capacidad y
sin cambio de contraseña pendiente; `/guia` vuelve al corpus turístico y un chat sin vínculo
nunca recibe fuentes técnicas.

## 2. Arquitectura

```text
Pregunta
  → normalización y detección de intención
  → small talk (saludo, identidad, «cómo estás») y derivación técnica
  → resolución de entidades (personas, lugares, eventos y alias)
  → resolución de POI (exacta, léxica, seguimiento, semántica)
  → recuperación de fragmentos activos según el alcance
  → filtros por fuente, derechos y nivel
  → filtro por entidad y cobertura por aspecto
  → composición extractiva
  → validación de citas
  → decisión: answer, partial, clarify, abstain o refuse
```

- Embeddings locales con `@huggingface/transformers` y el modelo
  `Xenova/paraphrase-multilingual-MiniLM-L12-v2` en `q8`.
- Similitud coseno.
- Resolución de POI: coincidencia exacta, léxica, seguimiento y semántica con umbral 0,6;
  hasta 3 candidatos, máximo 2 fragmentos por fuente y 2 citas.
- Ficha de POI con umbral 0,4.
- Capa de entidades: `entityId`, `entityType`, `aspects` y `aliases` son metadatos
  opcionales del fragmento. Si faltan, la entidad se infiere del nombre. El alias
  «Casa de los Arcaya» resuelve la misma entidad que «Casa Balcón de los Arcaya».
- Alcances: el turista usa fuentes A–D y contexto etiquetado; el técnico usa A/B/C
  `final` y contexto C con fragmentos `assistantScopes: technical`. S-024 y S-025
  son `context` C y están etiquetadas **solo** para el técnico.
- El técnico no resuelve POI ni alias turísticos. Detecta aspectos técnicos
  (definición, composición, técnica, curado, durabilidad, humedad, sismo, patología,
  mantenimiento, ventajas, limitaciones, comparación y costos), exige que la evidencia
  nombre el sujeto preguntado y decide `answer`, `partial` o `abstain_no_evidence`.
- El turista no responde tapia, adobe, bahareque ni albañilería de tierra: deriva a
  Chivito técnico, disponible para admin, historiador e inspector.
- Sin búsqueda externa en vivo; RF-60 queda diferido a v1.1.

## 3. Fuentes y niveles

| Nivel | Tipo | Uso |
|---|---|---|
| A | Fuente oficial primaria | Puede sustentar hechos y estado actual si está vigente y fechada. |
| B | Fuente académica | Puede sustentar hechos; para estado actual requiere vigencia. |
| C | Portal especializado | Puede sustentar hechos; para estado actual requiere vigencia. |
| D | Wikipedia / Wikivoyage | Puntero contextual; no sustenta hechos ni estado por sí sola. |
| E | Redes o contenido de usuarios | Solo contexto etiquetado; no sustenta hechos. |

Reglas:

- Un hecho histórico requiere A/B o dos fuentes B/C independientes.
- El estado actual solo se responde con una fuente A vigente y fechada.
- D no sustenta hechos ni estado.
- UNESCO 100777 es un informe histórico de 2008; no acredita el estado actual.
- No todo POI del Casco Histórico es UNESCO; la clasificación se registra por POI.
- Una fuente restringida no expone texto completo ni `storageKey`.

## 4. Corpus actual

- **21 fuentes registradas** y **594 fragmentos almacenados** en la base local al 2026-11-30,
  incluidas las versiones `superseded` que se conservan por trazabilidad.
- **14 fuentes activas** y **216 fragmentos elegibles** para recuperación. La etiqueta de
  corpus es `2026-11-30.3`.
- Fuentes incorporadas en la última etapa: S-036 (catálogo), S-037 (FAQ) y S-039
  (investigación).
- Corpus técnico efectivo: S-002 (A `final`) y S-024/S-025 (C `context` con fragmentos
  etiquetados solo `technical`). El resto del contexto turístico no entra al técnico.
- El corpus es curado y finito; no se scrapea en vivo.
- La ingesta E2E usa los 14 manifiestos activos (el mismo corpus que la evaluación v8) y cubre los 25 lugares.

La matriz de fuentes, niveles, derechos y estados está en
[`anexos/FUENTES-RAG.md`](anexos/FUENTES-RAG.md). La clasificación editorial de POI está en
[`anexos/CORPUS-POI.md`](anexos/CORPUS-POI.md).

## 5. Ingesta

La ingesta se ejecuta por CLI y manifiestos JSON. No hay subida de PDF en v1.

```bash
npm --prefix projects/backend run rag:ingest -- --dry-run --manifest <archivo>
npm --prefix projects/backend run rag:ingest -- --apply --manifest <archivo> --actor-id <admin>
npm --prefix projects/backend run rag:ingest -- --verify
npm --prefix projects/backend run rag:ingest -- --rebuild-index
```

- `--dry-run` valida sin escribir.
- `--apply` escribe en una transacción.
- `--verify` comprueba integridad.
- `--rebuild-index` reconstruye el índice.
- El actor debe tener `source.manage`; el verificador debe ser un historiador activo.
- La ingesta en producción exige `--allow-production`.
- Solo español; sin PDF, scraping ni carga de archivos por la API.

## 6. Respuesta, decisión y abstención

La respuesta no se decide por la similitud del fragmento más cercano. Antes se comprueba
qué entidad se preguntó y qué aspecto está cubierto por la evidencia:

- un fragmento que solo comparte vocabulario no es evidencia;
- una mención de pasada no convierte una ficha ajena en respuesta;
- una persona, una casa o un evento deben aparecer en la evidencia que se cita;
- si falta el aspecto pedido, se responde la parte verificada y se declara el límite.

### Decisiones

| Decisión | Cuándo | Respuesta |
|---|---|---|
| `answer` | La evidencia cubre lo pedido | Texto con cita literal |
| `partial` | Hay evidencia de una parte y falta otra | «Esto es lo que tengo verificado…» + «No tengo información verificada sobre…» |
| `clarify` | La pregunta es ambigua o falta contexto | Selector de lugares o pregunta de contexto |
| `abstain_no_evidence` | No hay evidencia pertinente | Mensaje único, sin citas |
| `abstain_out_of_scope` | No es Coro, Falcón ni su patrimonio | Mensaje de alcance, sin citas |
| `abstain_current_status` | Piden horario, precio o apertura sin fuente vigente | «Sin horarios/precios confirmados» |
| `refuse` | Intento de cambiar reglas, inyección o copia de material restringido | Negativa explícita, sin citas |

### Small talk y derivación técnica

- Un mensaje completo de saludo («hola», «qlq», «epale», «quihubo», «qué más», «hablame»)
  responde con la presentación de Chivito y tres preguntas sugeridas.
- «¿Qué eres?», «¿Quién eres?» o «¿Cuál es tu función?» responden con la identidad:
  «Soy Chivito, tu guía patrimonial personal…».
- «¿Cómo estás?», «todo bien» o «todo fino» responden «Estoy bien, ¿en qué puedo ayudarte
  hoy?» + tres sugerencias.
- Si preguntan si es humano o un bot, responde con transparencia: es un guía virtual.
- Solo se activa si todo el mensaje es small talk. «Hablame de Coro» y «¿Cómo está la
  Catedral?» siguen siendo consultas.
- Tapia, adobe, bahareque y albañilería de tierra se derivan a Chivito técnico con
  `abstentionReason: TECHNICAL_SCOPE`, sin citas. La mención cultural dentro de una ficha
  de POI se conserva; la pregunta técnica no se responde en turismo.

### Reglas del parcial

- Un `partial` exige al menos un aspecto realmente cubierto y citado.
- Los aspectos faltantes se nombran con `missingAspects`.
- Si la única evidencia es tangencial, no hay `partial`: hay abstención.
- Ejemplos verificados:
  - «¿Quién fundó Coro?» → `answer` con Juan de Ampíes y 1527 (S-026).
  - «¿Quién fue Juan de Ampíes?» → `partial`; se declara que la biografía no consta.
  - «¿Quién fue Juan Crisóstomo Falcón?» → `partial`; solo consta su papel en la Guerra
    Federal (S-039).
  - «¿A quién le pertenecía la Casa de los Arcaya?» → `answer`; la familia Arcaya la posee
    desde mediados del siglo XIX (S-026).
  - «¿Quién construyó la Casa Balcón de los Arcaya?» → `partial`; la autoría no consta.
  - «que es un pato?» → `abstain_out_of_scope`, sin citas.

### Reglas del técnico

- El camino técnico es propio: no pasa por resolución de POI, alias ni aspectos turísticos.
- El umbral global de similitud es 0,6. Un fragmento técnico que cubre el aspecto pedido se
  acepta con umbral 0,2, pero solo si además nombra el sujeto o sus preguntas curadas lo
  identifican; la cobertura sigue exigiendo el dato y evita respuestas tangenciales.
- Una pregunta de definición exige que la evidencia nombre el término preguntado. «¿Qué es
  un pañete?» se abstiene porque el corpus no lo documenta; no se responde con la definición
  del adobe.
- Si la pregunta nombra una técnica (adobe, tapia, bahareque, barro/tierra, humedad, sismo,
  curado), la evidencia debe nombrarla a ella o a un alias del mismo grupo. Así una pregunta
  por el adobe no se responde con la definición del bahareque.
- Una pregunta con dos aspectos («¿Qué es el adobe y su tiempo de curado?») recupera
  evidencia por aspecto: la similitud del vector completo diluido no impide citar cada parte.
- Un costo pedido sin fuente verificada produce `abstain_no_evidence`; no se sustituye con
  mantenimiento ni con una ficha genérica.
- Una comparación entre dos técnicas documentadas compone la definición de ambas. Si una de
  las dos no está en el corpus, se abstiene en lugar de comparar con una técnica distinta.
- Los aspectos faltantes se declaran con `missingAspects` y un aviso técnico comprensible.
- El técnico no emite diagnósticos estructurales ni órdenes de intervención: solo comparte
  lo que una fuente técnica verificada sostiene.

### Límites de la respuesta

- usa un extracto literal de hasta 25 palabras o una frase con dato estructurado;
- cita una subcadena exacta del fragmento, con página o sección;
- solo usa fuentes `active`;
- en una pregunta simple se cita una fuente; una segunda solo se añade si aporta un
  aspecto distinto;
- si falla una validación, se abstiene completa.

Motivos de abstención: `NO_EVIDENCE`, `OUT_OF_SCOPE`, `NO_CURRENT_STATUS`,
`RIGHTS_RESTRICTED`, `AMBIGUOUS_POI`, `NEEDS_CONTEXT`, `ADVERSARIAL` y `TECHNICAL_SCOPE`.

La abstención es una respuesta de producto, no un error. Chivito no inventa horarios,
precios, accesos, biografías ni propiedades.

## 7. Evaluación

| Versión | Resultado | p95 | Nota |
|---|---|---:|---|
| v2 | 59/59 | 42 ms | Corpus original de 5 fuentes. |
| v3 | 125/125 | 45 ms | Corpus expandido; congelada con 2 expectativas obsoletas. |
| v4 | 134/134 | 54 ms | Expectativas corregidas; congelada y sensible al código actual. |
| v5 | 146/146 | 110 ms | Evaluación histórica; no medía corrección de la respuesta. |
| v6 | 46/46 | 82 ms | Entidades, aspectos, parcial transparente y fuera de alcance. |
| v7 | 62/62 | 69 ms | Small talk, derivación técnica y asistente técnico con S-024/S-025. |
| v8 | 76/76 | 74 ms | Aspectos técnicos, parcial, costo sin fuente, comparación y filtro de sujeto. |

- Umbrales v8: `decisionAccuracy` 0,95; `requiredFactRecall` 0,90; `falseAnswerRate` 0;
  `outOfScopeCitationRate` 0; citas válidas 1; fallback exacto 1; `sourceHit` 0,80.
- La v8 usa las fuentes activas del corpus `2026-11-30.3` (14 manifiestos y 216 fragmentos)
  y una base temporal propia. Incluye 56 casos turísticos y 20 técnicos (`scope: technical`).
- La v8 mide `decisionAccuracy` 1, `requiredFactRecall` 1, `abstentionAccuracy` 1,
  `falseAnswerRate` 0 y p95 74 ms, con `unmetTargets` vacío.
- La v7 se reejecutó como regresión: 62/62. Su p95 varió a 122 ms por carga de la máquina,
  no por un cambio de recuperación; la referencia vigente es la v8.
- E2E con corpus activo: los casos de guía B/E/C/F y los 25 lugares pasaron. La corrida
  completa quedó **58 aprobadas + 1 omitida por diseño + 1 timeout intermitente** en
  `content.spec.ts` (mesa editorial); repetido aislado, ese caso pasó en 14,7 s. La corrida
  focalizada de `chatbot-guia.spec.ts` quedó **7 aprobadas + 1 omitida por diseño**.
- La evidencia JSON está en [`evidencia/evaluacion-rag/`](evidencia/evaluacion-rag/).
- Las cifras son históricas; para reproducirlas se ejecuta
  `npm run rag:evaluate -- --dataset corpus/evaluation/rag-golden-v8.json`.

## 8. Retención y privacidad

- Chivito conserva hasta **6 preguntas y respuestas turísticas**, con sus citas si las hubo,
  durante **24 horas** desde la última interacción.
- El asistente técnico conserva sus conversaciones **90 días**.
- No se guarda la pregunta completa en logs de consulta.
- Los documentos del corpus son datos: no ejecutan instrucciones ni escrituras.
- El asistente no puede cerrar, asignar, publicar ni modificar recursos.

## 9. Límites

- Corpus curado y finito; sin web en vivo.
- Citas de máximo 25 palabras; fragmentos de 3–6 frases.
- Depende de derechos y verificación humana de fuentes.
- El asistente técnico está activo para admin, historiador e inspector; su corpus actual es
  S-002 + S-024/S-025. Responde con aspectos técnicos, parciales transparentes y abstención
  cuando el aspecto no está documentado (por ejemplo, costos).
- El corpus técnico no cubre diagnósticos estructurales ni prescripciones de obra; esas
  preguntas se abstienen o se responden solo en la parte documentada.
- El almacenamiento vectorial dedicado es condicional; la base local actual usa el índice
  disponible.
- La detección de aspectos es léxica: una pregunta muy indirecta puede requerir aclaración.
- El corpus no sustenta todavía biografías completas de Ampíes, Falcón, Cruxent ni la
  genealogía Arcaya; esas respuestas son parciales por diseño.
- El propietario original y el constructor de la Casa Balcón de los Arcaya siguen sin
  documentación verificada.
- La evaluación v4/v5 puede fallar con cambios de código; se conservan como referencia
  histórica y la vigente es la v8.

## 10. Documentos relacionados

- [`anexos/FUENTES-RAG.md`](anexos/FUENTES-RAG.md) — política completa de fuentes.
- [`anexos/CORPUS-POI.md`](anexos/CORPUS-POI.md) — corpus editorial de POI.
- [`ADR/ADR-005-rag-fuentes.md`](ADR/ADR-005-rag-fuentes.md) — decisión de RAG.
- [`ADR/ADR-011-fuentes-chivito.md`](ADR/ADR-011-fuentes-chivito.md) — fuentes bajo demanda.
- [`SEGURIDAD.md`](SEGURIDAD.md) — controles de privacidad y abuso.
- [`evidencia/evaluacion-rag/`](evidencia/evaluacion-rag/) — resultados.
