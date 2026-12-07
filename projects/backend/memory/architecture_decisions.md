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