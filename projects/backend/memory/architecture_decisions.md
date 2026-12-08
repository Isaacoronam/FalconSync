# Decisiones locales — Backend

Registro oficial: [`../../../memory/architecture_decisions.md`](../../../memory/architecture_decisions.md).
Aquí se conserva el detalle de las decisiones que afectan a la API, los datos, los servicios
y el despliegue del backend.

## 2026-12-04 — Configuración PM2 canónica en `infra-docs`

- **Contexto:** la configuración de PM2 vivía en `projects/backend/ecosystem.config.cjs`,
  separada de la carpeta de infraestructura que exige el profesor.
- **Decisión:** la copia canónica pasa a `infra-docs/infra/pm2/ecosystem.config.cjs`, con
  `cwd` calculado hacia `projects/backend` y logs en `projects/backend/logs/`.
- **Alternativas:** mantener una copia en el backend o duplicar la configuración. Se
  descartaron porque crean dos fuentes de verdad.
- **Consecuencias:** los comandos de PM2 se ejecutan desde la raíz con la ruta de
  `infra-docs`; el backend no necesita PM2 para desarrollo.
- **Enlaces:** [`../../../infra-docs/infra/pm2/ecosystem.config.cjs`](../../../infra-docs/infra/pm2/ecosystem.config.cjs).

## 2026-12-05 — Reportes moderados, activos patrimoniales y notificaciones

- **Contexto:** el formulario web pedía GPS, no había activos sembrados, el historiador no
  podía adjuntar evidencia a su reporte y el admin no podía retirar reportes. Socket.IO
  seguía en diseño.
- **Decisión:** clasificar los POI con `patrimonialStatus` según `CORPUS-POI.md`; sembrar
  10 activos primarios enlazados; exigir un único destino por reporte; retirar el GPS del
  formulario web; añadir `report.evidence.attach` y `report.delete`; implementar borrado
  lógico con motivo y restauración; persistir `Notification` y emitir por Socket.IO con
  ticket de 60 s; enviar correo best-effort a inspectores y admins.
- **Alternativas:** etiquetar todo el casco como UNESCO (descartada por RN-20/D-24); borrado
  físico (descartado por pérdida de trazabilidad); dar `evidence.upload` a todos los roles
  (descartada para no ampliar el alcance de inspecciones).
- **Consecuencias:** `api/realtime/` es un módulo nuevo registrado en `structure.test.js`;
  el seed de activos exige un admin activo; el correo no revierte la creación del reporte;
  los reportes histórico-documentales quedan para otra entrega.
- **Enlaces:** [`../../infra-docs/ADR/ADR-004-tiempo-real.md`](../../infra-docs/ADR/ADR-004-tiempo-real.md),
  [`../../infra-docs/anexos/RBAC.md`](../../infra-docs/anexos/RBAC.md),
  [`seedHeritageAssets.js`](../seeders/seedHeritageAssets.js).

## 2026-12-05 — Curaduría 360° solo admin y catálogo patrimonial sin alta libre

- **Contexto:** `panorama.publish` pertenecía al historiador y el admin no podía publicar
  panoramas turísticos. Además, `POST /api/heritage-assets` y `asset.manage` permitían a
  inspector y admin declarar un activo desde la web, sin designación oficial.
- **Decisión:** asignar `panorama.publish` a admin y retirarlo del historiador; retirar
  `asset.manage` y el endpoint de alta de activos; conservar `GET /api/heritage-assets` como
  catálogo de solo lectura cargado por seed o importación oficial. `panoramaService` mantiene
  las validaciones de derechos, checksum, destino y auditoría.
- **Alternativas:** mantener la separación editorial anterior (descartada por el documento
  maestro y la decisión del responsable); permitir alta de activos con fuente obligatoria
  (descartada por la misma razón).
- **Consecuencias:** los tests de panorama usan admin para aprobar, publicar y archivar; los
  tests de conservación, evidencia y tiempo real crean `HeritageAsset` directamente como
  fixture; `POST /api/heritage-assets` desaparece del contrato OpenAPI; la edición técnica
  del catálogo queda pendiente con versionado.
- **Enlaces:** [`authorizationService.js`](../microservices/authorizationService.js),
  [`conservationRoutes.js`](../api/conservation/conservationRoutes.js),
  [`panoramaService.js`](../microservices/panorama/panoramaService.js),
  [`ADR-012`](../../infra-docs/ADR/ADR-012-curaduria-360-admin.md).

## 2026-12-06 — Mesa editorial con `ContentProposal` y revisión por pares

- **Contexto:** `content.edit` y `content.review` existían en la matriz RBAC, pero no había
  endpoints ni persistencia. El historiador no disponía de un flujo para corregir una ficha
  publicada sin una edición administrativa sin revisión.
- **Decisión:** crear `ContentProposal` con `baseSnapshot`, `proposed`, resumen, revisor y
  estados `draft`, `submitted`, `approved` y `rejected`. Implementar `/api/content` con
  `content.edit` para el autor y `content.review` para otro historiador. La aprobación aplica
  solo campos editoriales, actualiza `contentReviewedAt`, exige `If-Match`, detecta fichas
  cambiadas con `CONTENT_STALE` y se ejecuta en una transacción con auditoría obligatoria.
- **Alternativas:** editar `Location` directamente (descartada por falta de revisión y
  auditoría); permitir la autoaprobación (descartada por eliminar la revisión por pares);
  reutilizar la cola de conservación (descartada por mezclar diagnósticos técnicos con
  correcciones documentales).
- **Consecuencias:** nueva colección `contentproposals` y módulo `api/content/`; `AuditLog`
  admite acciones `content.*` y `Notification` admite `content.submitted` y
  `content.reviewed`; `structure.test.js` registra el módulo; la aprobación requiere replica
  set; las propuestas obsoletas deben rehacerse porque no hay rebase automático.
- **Enlaces:** [`contentService.js`](../microservices/contentService.js),
  [`ContentProposal.js`](../databases/models/ContentProposal.js),
  [`contentRoutes.js`](../api/content/contentRoutes.js),
  [`content.test.js`](../test/content.test.js),
  [`ADR-013`](../../infra-docs/ADR/ADR-013-mesa-editorial-historiador.md).

## 2026-12-06 — Reportes histórico-documentales y resolución transaccional

- **Contexto:** el historiador necesitaba una cola propia para incidencias documentales, sin
  reutilizar `Report`, sus estados ni la evidencia de conservación.
- **Decisión:** crear `HistoricalReport` con categorías `missing_source`, `date`, `attribution`,
  `rights`, `classification` y `other`; estados `open`, `accepted`, `rejected` y `resolved`;
  capacidades `historical.report.create` y `historical.report.review` exclusivas del
  historiador. El autor no revisa su reporte. Un reporte aceptado se vincula a una
  `ContentProposal` mediante `historicalReportId`; la aprobación de la propuesta ejecuta
  `resolveHistoricalReportForProposal` dentro de la misma transacción y con auditoría
  obligatoria.
- **Alternativas:** reutilizar `Report` (descartada por mezclar conservación y documentación);
  resolver con una nota manual (descartada por no corregir la ficha ni mantener revisión por
  pares); permitir al admin revisar (descartada por separar la curaduría de textos del gobierno).
- **Consecuencias:** nueva colección `historicalreports` y módulo `api/historical-reports/`;
  `AuditLog` admite `historical_report.*`; `Notification` admite
  `historical_report.created`, `historical_report.reviewed` y `historical_report.resolved`;
  `ContentProposal` incorpora `historicalReportId`; la aprobación sigue requiriendo replica set;
  no hay reapertura de reportes resueltos ni SLA automático.
- **Enlaces:** [`historicalReportService.js`](../microservices/historicalReportService.js),
  [`HistoricalReport.js`](../databases/models/HistoricalReport.js),
  [`historicalReportRoutes.js`](../api/historical-reports/historicalReportRoutes.js),
  [`historicalReports.test.js`](../test/historicalReports.test.js),
  [`ADR-014`](../../infra-docs/ADR/ADR-014-reportes-historicos-documentales.md).

## 2026-12-06 — Edición versionada de `HeritageAsset`

- **Contexto:** el catálogo quedó en solo lectura tras retirar `asset.manage`; las correcciones
  técnicas no tenían un flujo auditado y dependían del seed.
- **Decisión:** añadir `version` a `HeritageAsset` y una colección append-only
  `HeritageAssetVersion` con snapshot, campos modificados, motivo y actor. Implementar
  `PATCH /api/heritage-assets/:id` con `asset.edit` exclusivo de admin, `If-Match`, motivo
  ≥ 10 y auditoría obligatoria. La transacción actualiza activo, versión y `AuditLog`; si algo
  falla, no se aplica nada. `code`, `locationId`, `status`, `notes` y `createdBy` son inmutables
  desde la edición técnica.
- **Alternativas:** restaurar `asset.manage` (descartada porque la creación sigue siendo una
  importación oficial); editar sin versionado (descartada por falta de trazabilidad); permitir a
  inspector o historiador editar (descartada por la gobernanza del catálogo).
- **Consecuencias:** nuevo módulo `api/heritage-assets/`; la API pública conserva el listado y
  añade detalle; el historial de versiones exige `asset.edit` o `audit.read`; la edición
  requiere replica set; no hay rollback ni archivo lógico desde la UI.
- **Enlaces:** [`heritageAssetService.js`](../microservices/heritageAssetService.js),
  [`HeritageAssetVersion.js`](../databases/models/HeritageAssetVersion.js),
  [`heritageAssetRoutes.js`](../api/heritage-assets/heritageAssetRoutes.js),
  [`heritageAssets.test.js`](../test/heritageAssets.test.js),
  [`ADR-015`](../../infra-docs/ADR/ADR-015-edicion-tecnica-activos.md).

## 2026-12-06 — Una sola instancia local de MongoDB en 27018

- **Contexto:** el equipo tenía dos MongoDB independientes, `27017` (servicio de Windows) y `27018` (replica set de un nodo). La app usaba `27018`, pero varias suites usaban `27017`; al sustituir un `dbpath` se perdió de vista la base buena con los 360 y el corpus.
- **Decisión:** FalconSync usa una sola instancia local, el replica set de un nodo en `27018`, con `dbpath` estable en `%LOCALAPPDATA%\FalconSync\mongo-data` y arranque en el acceso directo `FalconSync MongoDB`. Todas las suites de backend y el E2E usan esa misma instancia. `27017` pertenece a un servicio de Windows ajeno y queda fuera de la app y de las pruebas.
- **Alternativas:** mantener dos instancias (descartada porque ya provocó datos partidos); usar `27017` standalone (descartada porque conservación, evidencia, editorial, activos y RAG exigen transacciones); instalar otro servicio (descartado porque requiere administrador y añade mantenimiento).
- **Consecuencias:** una sola URI (`mongodb://127.0.0.1:27018/falconsync?replicaSet=falconsyncTest`), un solo `dbpath`, un solo proceso de trabajo y cero réplicas reales. El arranque automático es de usuario; para deshabilitar el servicio `27017` hace falta elevación. Los respaldos se guardan como archivos `mongodump`, no como réplicas.
- **Enlaces:** [`memory/error_solutions.md`](error_solutions.md), [`OPERACION.md`](../../infra-docs/OPERACION.md), [`README.md`](../../README.md).
## 2026-12-06 — Ajustes de coordenadas documentados en `seed:verify`

- **Contexto:** la base de desarrollo conserva dos coordenadas que difieren del seed (`medanos-de-coro`, 1613 m; `casa-museo-locos-de-la-vela`, 101 m). `seed:verify` las trataba como advertencias y terminaba con código 1, aunque las suites usan su propio seed limpio.
- **Decisión:** `seedLocations.js` declara una lista explícita `COORDINATE_ADJUSTMENTS` con el punto conservado y su motivo. `verifyLocations` informa el ajuste como documentado solo si la base sigue a 15 m o menos del punto registrado; cualquier otra desviación de más de 25 m sigue siendo una advertencia.
- **Alternativas:** sobrescribir el seed con las coordenadas de la base (descartada mientras no exista fuente documentada de la diferencia); ignorar toda desviación (descartada porque ocultaría errores reales).
- **Consecuencias:** `npm run seed:verify` contra la base de desarrollo termina con código 0 y muestra los dos ajustes; si la base se aleja del punto documentado, la advertencia reaparece. La fuente de ambos puntos sigue pendiente de contraste con trabajo de campo.
- **Enlaces:** [`seedLocations.js`](../seeders/seedLocations.js), [`seedLocations.test.js`](../test/seedLocations.test.js), [`OPERACION.md`](../../../infra-docs/OPERACION.md), [`POI.md`](../../../infra-docs/anexos/POI.md).
## 2026-12-06 — La API sobrevive sin MongoDB y expone readiness real

- **Contexto:** al cerrar MongoDB, la API seguía viva pero respondía 500 en todas las rutas con datos y `/api/health` decía `ok`. Si la API arrancaba con la base caída, `connectDB` fallaba, `startServer` terminaba con `process.exit(1)` y `node --watch` no la reiniciaba.
- **Decisión:** la API arranca en modo degradado y reintenta la conexión con retroceso de 2 s a 30 s; `/api/health` responde 503 `degraded` sin base; un guard de `/api` devuelve 503 `DATABASE_UNAVAILABLE` con `Retry-After` en milisegundos antes de consultar; los errores de Mongo se mapean a 503 en lugar de 500.
- **Alternativas:** mantener el fallo al arrancar (descartada: deja la API sin escuchar y confunde una caída de base con una caída de proceso); bufferizar consultas (descartada: cuelga las peticiones 5 s); devolver 500 genérico (descartada: oculta la causa y rompe la sonda de readiness).
- **Consecuencias:** `/api/health` cambia a 503 sin base; los clientes deben reintentar; las rutas estáticas y health siguen disponibles; `node --watch` sigue sin reiniciar procesos terminados, por lo que PM2 es la vía de operación continua; pruebas nuevas en `test/health.test.js` y `test/databaseErrors.test.js`.
- **Enlaces:** [`db.js`](../databases/db.js), [`server.js`](../bin/server.js), [`databaseGuard.js`](../middlewares/databaseGuard.js), [`errorHandler.js`](../middlewares/errorHandler.js), [`OPERACION.md`](../../../infra-docs/OPERACION.md).
## 2026-12-06 — Instancia estable sin watcher sobre node_modules

- **Contexto:** `node --watch bin/server.js` vigilaba también `node_modules`. Al cargar el modelo de embeddings de Chivito, `onnxruntime-node` cambió archivos dentro de `node_modules`; el watcher reinició la API en medio de la consulta y un segundo watcher chocó con `EADDRINUSE`, dejando un proceso huérfano en el puerto 3000.
- **Decisión:** la instancia local de uso se ejecuta con `npm start` (sin watcher). `npm run dev` usa `--watch-path` solo sobre `api`, `bin`, `databases`, `helpers`, `microservices`, `middlewares`, `seeders`, `scripts` e `index.js`, y `--watch-kill-signal=SIGKILL` para liberar el puerto antes de reiniciar. El apagado ordenado cierra conexiones ociosas y fuerza el resto a los 5 s.
- **Alternativas:** `nodemon` (descartada para no añadir dependencia); mantener `node --watch` (descartada porque vigila `node_modules`); matar el proceso a mano (descartada por fragilidad).
- **Consecuencias:** una sola instancia de backend; los cambios en `node_modules`, `uploads` y `logs` ya no reinician la API; en desarrollo un cambio de código reinicia con SIGKILL y no espera apagado ordenado; PM2 sigue siendo la vía de producción.
- **Enlaces:** [`package.json`](../package.json), [`server.js`](../bin/server.js), [`README.md`](../README.md), [`OPERACION.md`](../../../infra-docs/OPERACION.md).
## 2026-12-07 — MongoDB local como servicio de Windows en 27018

- **Contexto:** el arranque por el acceso directo `FalconSync MongoDB` ejecutaba `mongod` en una consola minimizada. Cerrar esa ventana detenía la base y la API quedaba degradada; el usuario pidió que la base fuera invisible y sobreviviera al cierre de sesión.
- **Decisión:** la instancia local de FalconSync en `27018` se ejecuta como servicio de Windows `FalconSyncMongoDB` (inicio automático, cuenta `LocalSystem`), con configuración en `%LOCALAPPDATA%\FalconSync\mongod-27018.cfg`, `dbPath` en `%LOCALAPPDATA%\FalconSync\mongo-data` y log en `%LOCALAPPDATA%\FalconSync\logs\mongod-27018.log`. El acceso directo de Inicio se retiró y quedó respaldado; `start-mongo.cmd` se conserva como alternativa manual. Esta decisión reemplaza solo el mecanismo de arranque de la decisión del 2026-12-06; la instancia única en `27018` se mantiene.
- **Alternativas:** lanzador oculto `.vbs` o tarea programada (descartada: depende de la sesión y no arranca sin inicio de sesión); mantener el acceso directo minimizado (descartada: seguía habiendo ventana y cerrarla detenía la base); reutilizar el servicio `MongoDB` de `27017` (descartada: es un standalone ajeno y no tiene el replica set de FalconSync).
- **Consecuencias:** MongoDB arranca con Windows y no muestra consola; iniciar o detener el servicio requiere elevación; la API reconecta sola cuando la base vuelve. El respaldo previo está en `%LOCALAPPDATA%\FalconSync\backups\2026-12-07-pre-servicio\` (`mongodump` y copia del `dbPath`). El servicio `MongoDB` de `27017` sigue detenido y manual.
- **Verificación:** servicio `Running`/`Automatic`, proceso `mongod` en sesión 0, replica set `falconsyncTest` en `PRIMARY`, `/api/health` 200, `/api/locations` 200, `/api/panoramas` 200 y `/api/assistant/status` con `tourist.available=true`.
- **Enlaces:** [`OPERACION.md`](../../../infra-docs/OPERACION.md), [`README.md`](../../../README.md), [`context/system_context.md`](../../../context/system_context.md).
## 2026-12-07 — Bot de Telegram con arranque automático local

- **Contexto:** el bot de Telegram es un proceso separado y, sin PM2, solo vivía mientras su terminal seguía abierta. Se pidió que arrancara con el sistema y que el MCP siguiera disponible sin una ventana visible.
- **Decisión:** en este equipo, el bot se inicia al iniciar sesión mediante la tarea programada `FalconSync Telegram`, que ejecuta `%LOCALAPPDATA%\FalconSync\start-telegram.vbs` con ventana oculta. El lanzador comprueba que no haya otra instancia, escribe en `projects/backend/logs/telegram-out.log` y `telegram-error.log` y espera al proceso; el MCP se lanza como hijo bajo demanda. La tarea usa `MultipleInstances=IgnoreNew` y hasta tres reintentos cada minuto.
- **Alternativas:** PM2 con `prj14-falconsync-telegram` (se conserva como vía canónica de producción, pero PM2 no está instalado en este equipo); acceso directo en Inicio (descartado: no tiene supervisión ni logs); servicio de Windows con wrapper (descartado por requerir una dependencia adicional y elevación).
- **Consecuencias:** el bot arranca después del inicio de sesión, no antes; si el usuario no inicia sesión, no hay bot. El MCP no abre puertos y solo existe mientras el bot esté vivo. Iniciar el bot manualmente cuando la tarea ya lo tiene activo puede duplicar la instancia; el lanzador solo protege el arranque automático.
- **Verificación:** tarea `FalconSync Telegram` registrada con trigger `AtLogOn`; una ejecución manual con el bot ya activo terminó con resultado 0 sin duplicar la instancia; tras detener el bot, la tarea lo relanzó en `Running` y `telegram-out.log` mostró `Bot @Falconsync_bot en modo polling`. El MCP se inicia como hijo en la primera herramienta, comportamiento observado en el arranque manual previo.
- **Enlaces:** [`telegramBot.js`](../bin/telegramBot.js), [`mcpClient.js`](../microservices/telegram/mcpClient.js), [`INTEGRACION-TELEGRAM.md`](../../../infra-docs/anexos/INTEGRACION-TELEGRAM.md), [`OPERACION.md`](../../../infra-docs/OPERACION.md).
## 2026-12-07 — Capa de decisión y entidades para la guía turística

- **Contexto:** la recuperación respondía por similitud del fragmento más cercano. «¿Qué es un pato?» devolvía la ficha del bahareque, «¿Quién fue Juan de Ampíes?» citaba el Paseo Miranda y «¿Quién fue Juan Crisóstomo Falcón?» respondía con el Museo Cruxent. El corpus es POI-céntrico y no distinguía personas, propiedades ni aspectos.
- **Decisión:** se añade una capa de decisión previa a la composición con siete estados (`answer`, `partial`, `clarify`, `abstain_no_evidence`, `abstain_out_of_scope`, `abstain_current_status`, `refuse`) y un registro de entidades con alias. La evidencia debe nombrar la entidad preguntada y cubrir el aspecto pedido; si falta un aspecto, la respuesta es parcial y declara el límite. «Casa de los Arcaya» es alias de «Casa Balcón de los Arcaya». Los fragmentos admiten `entityId`, `entityType`, `aspects` y `aliases` como metadatos opcionales.
- **Alternativas:** responder siempre con el fragmento más cercano (descartada: genera respuestas falsas); abstención total ante cualquier duda (descartada: pierde datos verificados útiles); sumar un LLM para decidir (descartada: no hay modelo local viable en este equipo y no corrige la recuperación).
- **Consecuencias:** «¿Quién fue Ampíes?» responde parcialmente que fundó Coro en 1527 y declara que la biografía no consta; «¿Quién fundó Coro?» responde con S-026; «¿A quién le pertenecía la Casa de los Arcaya?» responde con la familia Arcaya desde el siglo XIX. Los casos fuera de alcance no citan fuentes. La evaluación v6 mide decisión, hechos requeridos, hechos prohibidos y citas fuera de alcance.
- **Enlaces:** [`entityRegistry.js`](../microservices/entityRegistry.js), [`answerability.js`](../microservices/answerability.js), [`assistantService.js`](../microservices/assistantService.js), [`rag-golden-v6.json`](../corpus/evaluation/rag-golden-v6.json), [`RAG.md`](../../../infra-docs/RAG.md).
## 2026-12-07 — Small talk venezolano y Chivito técnico para roles

- **Contexto:** la guía solo reconocía saludos neutros; «qlq», «epale», «hablame» o «¿qué eres?» caían en recuperación o en el fallback. Además, S-024 y S-025 ya declaraban `assistantScopes: ["tourist","technical"]`, pero el alcance técnico solo aceptaba `usagePolicy: final` y las dejaba fuera; el turista terminaba respondiendo tapia/adobe aunque el modo técnico existía para admin, historiador e inspector.
- **Decisión:** se añade una capa de small talk exacta (saludo, identidad, «¿cómo estás?», humanidad) con respuestas propias y tres sugerencias. El turista deriva tapia, adobe, bahareque y albañilería de tierra a Chivito técnico (`TECHNICAL_SCOPE`, sin citas). El alcance técnico acepta `final` A/B/C y `context` C; los fragmentos técnicos siguen filtrados por `assistantScopes`. Se activa `RAG_TECHNICAL_ENABLED=true`, se presenta «Chivito técnico» y se revalida `assistant.inspection` y `mustChangePassword` en web, Telegram y MCP.
- **Alternativas:** mantener tapia/adobe en turismo (descartada: mezcla guía y asistencia técnica); crear fuentes nuevas `final` (descartada: S-024/S-025 ya tienen derechos verificados y alcance técnico declarado); abrir el técnico a todos (descartada: RBAC y datos internos).
- **Consecuencias:** el técnico efectivo es S-002 + S-024/S-025; se abstiene fuera de esos temas y no diagnostica. El turista no recibe citas de S-024/S-025 para preguntas técnicas. `technical.available` es true con el flag y el corpus; la SPA oculta el modo a no autorizados y Telegram/MCP lo deniegan.
- **Verificación:** `npm run test:backend` → 278/278; frontend 142/142; build correcto; `rag:evaluate --dataset corpus/evaluation/rag-golden-v7.json` → 62/62, `unmetTargets` vacío, `falseAnswerRate` 0, p95 69 ms; E2E con corpus activo → casos de guía B/E/C/F y 25 lugares aprobados; la corrida completa quedó 58+1+1 por un timeout intermitente de `content.spec.ts`, que pasó aislado.
- **Enlaces:** [`assistantService.js`](../microservices/assistantService.js), [`ragContract.js`](../databases/models/ragContract.js), [`handlers.js`](../microservices/telegram/handlers.js), [`tools.js`](../microservices/mcp/tools.js), [`rag-golden-v7.json`](../corpus/evaluation/rag-golden-v7.json), [`RAG.md`](../../../infra-docs/RAG.md).
## 2026-12-07 — Camino técnico propio y frontera real por alcance del corpus

- **Contexto:** el modo técnico era una bandera dentro del motor turístico: compartía POI, entidades y heurísticas, no tenía aspectos técnicos y fijaba `decision: answer` incluso cuando la evidencia no cubría lo pedido. S-024/S-025 estaban etiquetadas `tourist+technical`, así que la frontera dependía de un regex; «¿Cómo se prepara la mezcla de barro?» se respondía en turismo con S-025. Además, una pregunta con dos aspectos diluía el vector y no recuperaba ninguna cita.
- **Decisión:** `technicalAssistantService.js` es el camino propio del técnico, con las funciones de recuperación inyectadas desde el motor. `technicalAnswerability.js` define 13 aspectos técnicos, cobertura y decisión. El pipeline acepta fragmentos que cubren el aspecto pedido con umbral propio (0,2), exige que la evidencia nombre el sujeto preguntado, recupera por aspecto y compone parcial o abstención. S-024/S-025 quedan solo `technical` en el manifiesto. `rag:sync-scopes` alinea metadatos en una base ya ingerida y audita `source.scopes.updated`.
- **Alternativas:** rehacer todo el chatbot (descartada: riesgo alto sobre 287 pruebas y tres canales, sin resolver el corpus); seguir añadiendo regex al turista (descartada: la frontera seguía siendo textual); ingerir fuentes nuevas (descartada: no hay fuentes B autorizadas para ampliar).
- **Consecuencias:** el turista ya no recupera S-024/S-025; el técnico responde definición, composición, técnica, curado, durabilidad, humedad, sismo, patología, mantenimiento, ventajas, limitaciones, comparación y costos; un costo sin fuente se abstiene; una definición sin sujeto en la evidencia se abstiene; una comparación con un término no documentado se abstiene. El corpus sigue limitado a S-002/S-024/S-025 y no emite diagnósticos.
- **Verificación:** `npm run test:backend` 287/287; frontend 142/142; build correcto; `rag-golden-v8.json` 76/76, `unmetTargets` vacío, `decisionAccuracy=1`, `requiredFactRecall=1`, `abstentionAccuracy=1`, `falseAnswerRate=0`, p95 74 ms; v7 62/62; E2E focalizado `chatbot-guia` 7 aprobadas + 1 omitida; sonda real contra `falconsync_rag_eval` con respuestas correctas y abstención en «pañete»; API en vivo reiniciada con `technical.available=true`.
- **Enlaces:** [`technicalAssistantService.js`](../microservices/technicalAssistantService.js), [`technicalAnswerability.js`](../microservices/technicalAnswerability.js), [`syncRagScopes.js`](../scripts/syncRagScopes.js), [`rag-golden-v8.json`](../corpus/evaluation/rag-golden-v8.json), [`RAG.md`](../../../infra-docs/RAG.md), [`SEGURIDAD.md`](../../../infra-docs/SEGURIDAD.md).

## 2026-12-08 — QR de check-in estable, reimprimible e invalidable

- **Contexto:** cada generación del QR usaba un token aleatorio nuevo y reemplazaba el hash
  anterior. Reimprimir era imposible sin invalidar el QR ya colocado; si el administrador
  perdía el archivo, el QR físico dejaba de funcionar para los visitantes nuevos.
- **Decisión:** calcular el token con HMAC-SHA256 a partir de `locationId`,
  `checkInTokenVersion` y `CHECKIN_QR_SECRET` (o una clave derivada de `JWT_ACCESS_SECRET`).
  Se conserva el hash SHA-256 para aceptar tokens legados y como respaldo. `POST
  /api/admin/locations/:id/qr` genera o reimprime de forma idempotente; `POST
  /api/admin/locations/:id/qr/rotate` es la única invalidación explícita. La primera emisión
  audita `location.qr.generated`; las reimpresiones no escriben auditoría.
- **Alternativas:** varios hashes activos por lugar (descartada: deja de ser literalmente un
  QR por lugar y complica la administración); guardar el token en claro o cifrado
  (descartada: expone el token o exige otra clave); eliminar el token y confiar solo en la
  geocerca (descartada: debilita la prueba de presencia).
- **Consecuencias:** reimprimir no invalida las copias colocadas; los QR legados siguen
  funcionando hasta la invalidación. `checkInTokenVersion` solo incrementa al invalidar. El
  secreto dedicado debe respaldarse; si cambia, las copias antiguas validan por hash pero una
  reimpresión puede producir un QR distinto. El escáner deja de depender de `BarcodeDetector`
  y el check-in se limita por usuario, no por IP.
- **Verificación:** backend 288/288; frontend 143/143; build correcto; E2E
  `coro-aventura.spec.ts` 10/10 con reimpresión, foto del QR y ficha admin.
- **Enlaces:** [`checkInTokenService.js`](../microservices/checkInTokenService.js),
  [`adminLocationController.js`](../api/admin/adminLocationController.js),
  [`checkInController.js`](../api/check-ins/checkInController.js),
  [`generateCheckInQr.js`](../scripts/generateCheckInQr.js),
  [`ADR-016`](../../../infra-docs/ADR/ADR-016-qr-checkin-estable.md),
  [`AVENTURAS.md`](../../../infra-docs/anexos/AVENTURAS.md).
