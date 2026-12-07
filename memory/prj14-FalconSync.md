# Bitácora — prj14-FalconSync

Registro cronológico del proyecto 14. No duplica decisiones ni errores técnicos: los
enlaza. La identidad completa y el protocolo están en [`MEMORY.md`](../MEMORY.md) y
[`README.md`](./README.md).

## Identidad

- **Entrega:** `prj14-FalconSync`.
- **Catálogo del profesor:** `prj14-coro-360`.
- **Producto:** FalconSync.
- **Puerto:** `18514`.
- **Base y subdominio:** `db_prj14_coro360` y `coro-360.atd-latam.com` en el catálogo;
  solicitados `db_prj14_falconsync` y `falconsync.atd-latam.com` (pendientes de aprobación).

## 2026-11-08 — Estado de los cortes 0 a 5

- Se documentó el estado implementado de identidad, geografía, catálogo, autenticación,
  administración, aventuras, perfil y visitas 360°.
- Fuente histórica: [`infra-docs/archivo/FALCONSYNC.md`](../infra-docs/archivo/FALCONSYNC.md).

## 2026-11-13 — Fase 0 y Fase 1 documental

- Se crearon requisitos, RBAC, fuentes RAG, seguridad, operación y ADR.
- Se añadieron modelo de datos, casos de uso, contrato OpenAPI, wireframes, 360° y eventos.

## 2026-11-23 — Guía turística V2

- Recuperación semántica local con preguntas curadas y resolución de POI.
- Evaluación v2: 59/59. Verificación registrada: 149 backend, 89 frontend y 21 E2E.

## 2026-11-24 — Guía turística V3

- Corpus ampliado a 14 fuentes y 131 fragmentos; preguntas compuestas y citas por parte.
- Evaluación v3: 125/125. Verificación registrada: 156 backend, 89 frontend y 21 E2E.

## 2026-11-25 — Identidad Chivito, legal y Telegram

- Se consolidó la identidad visual Chivito y la celebración de check-in.
- Se implementó consentimiento legal demostrable y verificación de correo.
- Se cerró el MVP del canal de Telegram vía MCP.

## 2026-11-26 — Guía V5 y ajustes de recuperación

- Se corrigieron falsos positivos léxicos, consultas compuestas y avisos de acceso.
- Evaluación v5: 146/146; verificación registrada: 187 backend.

## 2026-11-27 — Arranque del bot de Telegram

- Se añadieron scripts raíz `telegram:start`, `telegram:commands:set`,
  `telegram:webhook:set`, `telegram:webhook:delete` y `mcp:start`.
- El bot quedó documentado como proceso independiente de la API.

## 2026-11-28 — Corpus disponible en el replica set

- El backend quedó conectado al replica set de `27018` con corpus elegible.
- Verificación registrada: 214 backend, 130 frontend, build correcto y 50 E2E aprobadas
  más 6 omitidas por diseño.
- Detalle: [`projects/backend/memory/error_solutions.md`](../projects/backend/memory/error_solutions.md).

## 2026-11-30 — Contexto temporal de Chivito

- ADR-011: fuentes bajo demanda, retención turística de 24 horas y hasta 6 turnos.
- Detalle: [`../infra-docs/ADR/ADR-011-fuentes-chivito.md`](../infra-docs/ADR/ADR-011-fuentes-chivito.md).

## 2026-12-04 — Reorganización documental y memoria federada

- `docs/` pasa a `infra-docs/` y se compacta en documentos canónicos con anexos, evidencia
  y archivo histórico.
- Se crea `MEMORY.md`, la bitácora del proyecto y la memoria local por ámbito.
- Se prepara la casa de máquinas: Nginx, PM2, despliegue, entorno, manuales y logos.
- Se solicita al profesor el cambio de base de datos y subdominio; queda pendiente.
- Detalle: [`infra-docs/README.md`](../infra-docs/README.md).

## 2026-12-04 — Carga local verificada

- MongoDB `27018` en replica set y primario.
- Base `falconsync`: 25 POI visibles, 23 panoramas, 21 fuentes y 594 fragmentos.
- API `http://localhost:3000/api/health` responde 200; SPA `http://localhost:4200` responde 200.
- Consulta RAG a la Catedral responde con 2 citas.
- El backend se ejecuta con `npm start` para evitar los reinicios del watcher sobre
  `node_modules`; el frontend queda con `ng serve`.

## 2026-12-04 — Angular 22 validado

- Se actualizó la SPA a Angular 22.3.2, CLI/build 22.3.0 y TypeScript 6.0.3 con las
  migraciones oficiales, sin NgModule y sin `zone.js`.
- Verificación: 131/131 pruebas unitarias, build de producción correcto y 51 E2E aprobadas
  más 6 omitidas por diseño.
- Se corrigió el historial de conservación para exponer `eventId`; desapareció la advertencia
  NG0955 en los detalles de reporte e inspección.
- Detalle: [`projects/frontend/memory/architecture_decisions.md`](../projects/frontend/memory/architecture_decisions.md)
  y [`projects/backend/memory/error_solutions.md`](../projects/backend/memory/error_solutions.md).

## Pendientes abiertos

- Aprobación del profesor para `db_prj14_falconsync` y `falconsync.atd-latam.com`.
- Confirmación de las 5 reglas de gobernanza del monorepo.
- Socket.IO y notificaciones en tiempo real: implementados para reportes; falta prueba de
  carga y sala por inspección.
- App Android Kotlin: solo esqueleto, sin compilación.
- Contenido 360° real y cierre del flujo completo de conservación.

## 2026-12-05 — Reportes moderados y tiempo real

- Se clasificaron los 25 POI con `patrimonialStatus` y se sembraron 10 activos patrimoniales
  enlazados a sus fichas (Catedral, casas, iglesias, plazas y Médanos).
- El formulario web de reportes quedó con destino único, sin GPS y con adjuntos de imágenes o
  PDF; el admin puede eliminar con motivo y restaurar desde la papelera.
- Se implementaron notificaciones persistidas, ticket de 60 s, Socket.IO y correo best-effort
  a inspectores y admins para reportes nuevos.
- Chivito técnico queda disponible para admin, historiador e inspector; Telegram incorpora
  `/tecnico` con validación de vínculo y capacidad.
- Verificación ejecutada: `npm run verify` completo → 230/230 pruebas de backend,
  131/131 de frontend, build de producción correcto y 51/51 E2E aprobadas (6 omitidas por
  diseño). `npm audit --omit=dev` sin vulnerabilidades en backend ni frontend.
- Pendientes: reportes histórico-documentales, corpus técnico aprobado, prueba de carga de
  Socket.IO, sala por inspección y validación E2E del nuevo flujo de moderación.

## 2026-12-05 — Curaduría 360° solo admin y catálogo patrimonial de solo lectura

- Se retiró `panorama.publish` al historiador y la ruta `/curaduria/panoramas`; admin es el
  único rol que crea, aprueba, publica y archiva panoramas 360°.
- Se eliminó el formulario “Nuevo activo patrimonial” y `POST /api/heritage-assets`. El
  catálogo de 10 activos se carga por seed oficial y queda de solo lectura.
- Se retiró `asset.manage`; inspector y admin solo consultan activos. La designación
  patrimonial no se declara desde la aplicación.
- Decisión formal en [`ADR-012`](../infra-docs/ADR/ADR-012-curaduria-360-admin.md) y D-33.
- Verificación ejecutada: `npm run verify` completo → 230/230 pruebas de backend, 131/131 de
  frontend, build de producción correcto y 51/51 E2E aprobadas (6 omitidas por diseño).
  El E2E de conservación se adaptó para usar la Catedral sembrada en lugar de crear un activo.
- Pendiente de fase 2: bandeja de contenido del historiador, reportes histórico-documentales
  y edición técnica auditada del catálogo.

## 2026-12-06 — Mesa editorial del historiador

- Se implementó `ContentProposal` y `/api/content`: propuestas sobre fichas publicadas con
  snapshot, estados `draft`, `submitted`, `approved` y `rejected`, revisión por pares y
  auditoría. El autor no puede aprobar su propia propuesta.
- La aprobación aplica solo campos editoriales, actualiza `contentReviewedAt` y responde
  `409 CONTENT_STALE` si la ficha cambió. Se ejecuta en una transacción con auditoría
  obligatoria y notifica por Socket.IO/correo de forma best-effort.
- La SPA incorpora `/contenido`, `/contenido/nuevo` y `/contenido/:id`, protegidas por
  `historianGuard`; el header muestra «Contenido» solo al historiador.
- Decisión formal en [`ADR-013`](../infra-docs/ADR/ADR-013-mesa-editorial-historiador.md) y D-34.
- Verificación ejecutada: `npm run verify` completo → 238/238 pruebas de backend, 135/135 de
  frontend, build de producción correcto y 52/52 E2E aprobadas (6 omitidas por diseño).
- Pendientes: reportes histórico-documentales, rebase automático de propuestas obsoletas,
  edición técnica auditada del catálogo y prueba de concurrencia con dos revisores.

## 2026-12-06 — Reportes histórico-documentales del historiador

- Se implementó `HistoricalReport` y `/api/historical-reports`: cola propia, categorías
  `missing_source`, `date`, `attribution`, `rights`, `classification` y `other`, prioridad,
  estados `open`, `accepted`, `rejected` y `resolved`, revisión por pares y auditoría. El autor
  no revisa su reporte.
- Un reporte aceptado se vincula a `ContentProposal`; la aprobación de la propuesta resuelve el
  reporte en la misma transacción. La SPA añade `/contenido/reportes` y el editor de contenido
  acepta `?reporte=:id`.
- Decisión formal en [`ADR-014`](../infra-docs/ADR/ADR-014-reportes-historicos-documentales.md)
  y D-35.
- Verificación ejecutada: `npm run verify` completo → 248/248 pruebas de backend, 140/140 de
  frontend, build de producción correcto y 53/53 E2E aprobadas (6 omitidas por diseño).

## 2026-12-06 — Edición técnica versionada de activos

- Se añadió `HeritageAsset.version` y `HeritageAssetVersion`; `PATCH /api/heritage-assets/:id`
  es exclusivo de admin (`asset.edit`), exige `If-Match`, motivo ≥ 10 y crea snapshot y
  auditoría en la misma transacción.
- La SPA incorpora `/admin/activos` y `/admin/activos/:id/editar`, con formulario, motivo e
  historial de versiones; la geometría `Polygon` se conserva sin editar.
- Decisión formal en [`ADR-015`](../infra-docs/ADR/ADR-015-edicion-tecnica-activos.md) y D-36.
- Verificación ejecutada: `npm run verify` completo → 256/256 pruebas de backend, 142/142 de
  frontend, build de producción correcto y 54/54 E2E aprobadas (6 omitidas por diseño).

## 2026-12-06 — Recuperación y consolidación de la base local

- Se recuperó la base de desarrollo desde el `dbpath` anterior del replica set: 26 POI, 23 panoramas 360 publicados con sus 69 archivos, 10 activos, 21 fuentes y 594 fragmentos.
- Se movió el `dbpath` estable a `%LOCALAPPDATA%\FalconSync\mongo-data` y se dejó arranque automático de usuario; la app y todas las suites usan `27018`.
- `/api/panoramas` devuelve 23 y `/api/assistant/status` muestra `tourist.available=true`.
- Verificación completa: 256/256 backend, 142/142 frontend, build correcto y 54 E2E aprobadas + 6 omitidas.
- Queda pendiente, por falta de privilegios, deshabilitar el servicio de Windows `27017`, que no forma parte de FalconSync. Los respaldos `mongodump` del 2026-12-06 se conservan fuera del repositorio.
## 2026-12-06 — Resiliencia de la API ante caídas de MongoDB

- La API ahora arranca y permanece en línea sin MongoDB, evita el buffer de consultas y responde `503 DATABASE_UNAVAILABLE` en milisegundos; al volver la base reconecta sola.
- `/api/health` expone readiness real: 200 `ok` con base y 503 `degraded` sin base.
- Verificación en vivo: se detuvo `27018` con la API en marcha, `/api/locations` respondió 503 en 5,5 ms y el proceso siguió vivo; al reiniciar `27018`, `/api/health` volvió a 200 y `/api/locations` a 200 sin reiniciar la API.
- Queda pendiente, por permisos de administrador, detener el servicio de Windows `27017`.
## 2026-12-06 — Instancia estable, Chivito verificado y servicio 27017 detenido

- Se eliminaron dos stacks duplicados de `npm run dev` y la causa de los reinicios: `node --watch` vigilaba `node_modules` y cortaba la API al cargar el modelo de Chivito.
- `npm run dev` ahora vigila solo código fuente y usa `--watch-kill-signal=SIGKILL`; la instancia local estable se levanta con `npm start`.
- Chivito respondió con citas en 16,7 s y la API siguió en el mismo proceso; el mapa y los POI responden 200 a través de la SPA.
- El servicio de Windows `MongoDB` de `27017` quedó **detenido y en inicio manual**; sus datos se conservan y FalconSync sigue en `27018`.
- Verificación: 26 POI, 23 panoramas, 10 activos, 21 fuentes, 594 fragmentos, `tourist.available=true` y API `health=200`.