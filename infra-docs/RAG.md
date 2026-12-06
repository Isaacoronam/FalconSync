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
| Técnico | Historiadores, inspectores y administradores | Implementado, cerrado hasta aprobar su corpus. |

El asistente técnico no usa Chivito ni su avatar. El chat es HTTP/RAG, sin WebSocket ni LLM
externo. En la web se abre con la capacidad `assistant.inspection`. En Telegram, `/tecnico`
exige una cuenta vinculada con esa capacidad; `/guia` vuelve al corpus turístico y un chat sin
vínculo nunca recibe fuentes técnicas.

## 2. Arquitectura

```text
Pregunta
  → normalización y detección de intención
  → resolución de POI (exacta, léxica, seguimiento, semántica)
  → recuperación de fragmentos activos
  → filtros por fuente, derechos y nivel
  → composición extractiva
  → validación de citas
  → respuesta con fuentes o abstención
```

- Embeddings locales con `@huggingface/transformers` y el modelo
  `Xenova/paraphrase-multilingual-MiniLM-L12-v2` en `q8`.
- Similitud coseno.
- Resolución de POI: coincidencia exacta, léxica, seguimiento y semántica con umbral 0,6;
  hasta 3 candidatos, máximo 2 fragmentos por fuente y 2 citas.
- Ficha de POI con umbral 0,4.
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

- **21 fuentes** y **594 fragmentos** en la base local al 2026-11-30.
- Etiqueta de corpus: `2026-11-30.3`.
- Fuentes incorporadas en la última etapa: S-036 (catálogo), S-037 (FAQ) y S-039
  (investigación).
- El corpus es curado y finito; no se scrapea en vivo.
- La ingesta E2E usa 21 manifiestos y cubre los 25 lugares.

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

## 6. Respuesta y abstención

Una respuesta válida:

- usa un extracto literal de hasta 25 palabras o una frase con dato estructurado;
- tiene 3–5 frases o hasta 500 palabras;
- cita una subcadena exacta del fragmento, con página o sección;
- solo usa fuentes `active`;
- si falla una validación, se abstiene completa.

Motivos de abstención:

- `NO_EVIDENCE`
- `OUT_OF_SCOPE`
- `NO_CURRENT_STATUS`
- `RIGHTS_RESTRICTED`
- `AMBIGUOUS_POI`

La abstención es una respuesta de producto, no un error. Chivito no inventa horarios,
precios, accesos ni estados.

## 7. Evaluación

| Versión | Resultado | p95 | Nota |
|---|---|---:|---|
| v2 | 59/59 | 42 ms | Corpus original de 5 fuentes. |
| v3 | 125/125 | 45 ms | Corpus expandido; congelada con 2 expectativas obsoletas. |
| v4 | 134/134 | 54 ms | Expectativas corregidas; congelada y sensible al código actual. |
| v5 | 146/146 | 110 ms | Última evaluación registrada. |

- Umbrales: citas válidas 1, fallback 1, abstención ≥ 90 %, citas revisadas ≥ 95 %.
- E2E Caso F: 25/25 lugares; 7 pruebas aprobadas + 1 omitida esperada.
- La evidencia JSON está en [`evidencia/evaluacion-rag/`](evidencia/evaluacion-rag/).
- Las cifras son históricas; para reproducirlas se ejecuta `npm run rag:evaluate`.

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
- El asistente técnico está cerrado hasta aprobar su corpus.
- El almacenamiento vectorial dedicado es condicional; la base local actual usa el índice
  disponible.
- La evaluación v4 puede fallar con cambios de código; se conserva como referencia histórica.

## 10. Documentos relacionados

- [`anexos/FUENTES-RAG.md`](anexos/FUENTES-RAG.md) — política completa de fuentes.
- [`anexos/CORPUS-POI.md`](anexos/CORPUS-POI.md) — corpus editorial de POI.
- [`ADR/ADR-005-rag-fuentes.md`](ADR/ADR-005-rag-fuentes.md) — decisión de RAG.
- [`ADR/ADR-011-fuentes-chivito.md`](ADR/ADR-011-fuentes-chivito.md) — fuentes bajo demanda.
- [`SEGURIDAD.md`](SEGURIDAD.md) — controles de privacidad y abuso.
- [`evidencia/evaluacion-rag/`](evidencia/evaluacion-rag/) — resultados.
