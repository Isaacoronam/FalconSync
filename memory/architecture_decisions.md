# Decisiones arquitectónicas registradas

## Estructura obligatoria del repositorio

Decisión del 18 de noviembre de 2026. Se adopta la estructura obligatoria definida por el responsable del proyecto y documentada en `AGENTS.md` y en este archivo. No existe un `ESTRUCTURA_PROYECTO.md` versionado; su contenido se consolidó aquí. Sustituye a la decisión anterior «Estructura por proyectos», que conservaba las estructuras internas para evitar reescrituras.

Estructura resultante:

- Raíz: `AGENTS.md`, `MEMORY.md`, `context/` (`system_context.md`, `business_rules.md`, `api_contracts.md`), `memory/`, `infra-docs/`, `rag-context/`, `opencode.json`, `skills/` y `projects/`.
- Backend: `api/` (`auth`, `users`, `uploads`, `adventures`, `check-ins`, `locations`, `conservation`, `evidence`, `panoramas`, `assistant`, `channels`, `sources`, `admin`, `realtime`), `assets/`, `bin/server.js`, `bin/mcpServer.js`, `bin/telegramBot.js`, `databases/`, `helpers/`, `logs/`, `microservices/` (incluye `mcp/`, `telegram/` y `realtime/`), `middlewares/`, `public/`, `scripts/`, `seeders/`, `uploads/` (`images/`, `documents/`, `apks/`), `.env.example`, `index.js` y `package.json`.
- Frontend: `src/app/{components,pages,services,models}` y `src/assets/`.
- Mobile: `src/{screens,components,services,models}` y `package.json`.

Criterios:

- Las rutas HTTP, los montajes `/api/...` y las URLs públicas no cambian. Los datos de MongoDB que guardan URLs (`/api/uploads/...`, `/images/locations/...`) siguen siendo válidos.
- `api/<módulo>/` agrupa rutas y controladores. `microservices/` es la capa de servicios de negocio e infraestructura; el proyecto sigue siendo un monolito modular, sin procesos separados. El nombre se conserva por la especificación.
- `databases/` contiene la conexión (`db.js`) y los modelos Mongoose (`models/`). `helpers/` agrupa configuración (`env.js`, `falcon.js`) y utilidades puras.
- `index.js` construye la aplicación Express y `bin/server.js` la pone a escuchar. Las pruebas importan `index.js`.
- Almacenamiento: `uploads/images/` es público (`UPLOAD_DIR`) y solo se sirve estáticamente en `/api/uploads`. `uploads/documents/` es privado (`UPLOAD_PRIVATE_DIR`): avatares, fotos de check-in y evidencia, entregados solo por endpoints autenticados.
- Las rutas por defecto de `uploads/` se calculan desde la raíz del backend, no desde el directorio de arranque.
- El arranque falla si `UPLOAD_PRIVATE_DIR` está dentro de `UPLOAD_DIR` o es igual a ella. El guard vive en `helpers/env.js` y lo cubre `test/uploads.test.js`; evita publicar evidencia y datos personales por el estático de `/api/uploads`.
- Las imágenes de POI del frontend viven en `src/assets/images/locations/` y se publican en la misma URL `/images/locations/`.

Excepciones (fuera de la especificación; necesarias para herramientas o convenciones):

- Raíz: `infra-docs/` (documentación e infraestructura, según `AGENTS.md`), `MEMORY.md`, `rag-context/`, `.github/` (CI), `.opencode/` (agentes, skills y conocimiento de OpenCode), `.git`, `.gitignore`, `.gitattributes`, `.editorconfig`, `.nvmrc`, `opencode.json`, `package.json` (scripts `npm run verify` y similares), `README.md` y `CONTRIBUTING.md`.
- Backend: `test/` (pruebas de `node --test`), `package-lock.json` y `README.md` del proyecto.
- Frontend: `e2e/`, `scripts/` (iconos de marca), `design/source/` (maestros locales de identidad), `src/environments/`, `src/styles/`, los archivos de arranque `src/main.ts` e `src/index.html`, los archivos raíz `src/app/app.{ts,html,scss,spec.ts,config.ts,routes.ts}`, el `README.md` del proyecto y la configuración de Angular, TypeScript, Prettier y Playwright.
- Mobile: `README.md` del esqueleto y `.gitkeep` de las carpetas reservadas.

Registro de decisiones (ADR): el detalle vive en `infra-docs/ADR/`, con su índice en `../infra-docs/ADR/README.md`. Este archivo resume las decisiones que afectan a la estructura y enlaza al ADR correspondiente cuando exista.

Consecuencias:

- `infra-docs/infra/pm2/ecosystem.config.cjs` permite ejecutar la API y el bot con PM2 en producción. PM2 no es una dependencia del proyecto.
- `projects/mobile/package.json` existe solo para cumplir la estructura. No declara dependencias, scripts ni configuración de compilación.
- Un `.env` local que conserve `UPLOAD_DIR=./uploads` o `UPLOAD_PRIVATE_DIR=./uploads-private` de una versión anterior debe cambiarse a `./uploads/images` y `./uploads/documents`, o eliminar esas claves para usar los valores por defecto.

## Skills de agentes

Las skills ejecutables permanecen en `.opencode/skills/`, que es la ruta de descubrimiento configurada en `AGENTS.md`. `skills/README.md` funciona como índice, no como copia de las skills.

## Adaptación del UNEFA AI Starter Kit

Se adoptó la separación entre contexto, reglas, contratos, skills y memoria. Las tecnologías y procedimientos de ejemplo no se tratan como arquitectura actual: no se incorporaron Socket.IO, `express-fileupload`, Bootstrap, endpoints de APK ni Angular 22. PM2 aparece solo como configuración opcional de despliegue (`infra-docs/infra/pm2/ecosystem.config.cjs`), exigida por la estructura obligatoria. La matriz de evidencia y decisiones está en [`memory/unefa-starter-kit-adaptation.md`](./unefa-starter-kit-adaptation.md). Se movió desde `context/` para que ese directorio contenga solo el contexto del sistema, las reglas de negocio y los contratos HTTP.

## Integración continua

Decisión del 19 de noviembre de 2026 (T1). El workflow `.github/workflows/ci.yml` se ejecuta en push y pull request a `develop`, `main` y `master`, además de `workflow_dispatch`. Un solo job ejecuta, en orden: `npm ci` y `npm audit --omit=dev` del backend, pruebas del backend, `npm ci` y `npm audit --omit=dev` del frontend, pruebas del frontend, build de producción, Chromium y E2E.

Criterios:

- MongoDB se inicia como replica set de un nodo con `mongo:9.0 --replSet falconsyncTest --bind_ip_all` y `rs.initiate()`, porque conservación, evidencia y E2E usan transacciones. El workflow espera `isWritablePrimary` antes de continuar.
- Se publica el mismo `mongod` en `27017` y `27018`: las suites que no usan transacciones apuntan al primer puerto y conservación, evidencia y E2E al segundo. No se define `MONGODB_URI_TEST` global para no colapsar todas las suites en una sola base. *(Actualizado el 2026-12-06: todas las suites usan `27018`; `27017` solo queda como dirección del miembro del replica set en CI. Ver «Una sola instancia local de MongoDB en 27018».)*
- `CI` se define como cadena (`'true'`) para evitar la coerción booleana de YAML; Playwright lo usa para elegir Chromium, reintentos y reporte GitHub.
- El reporte de Playwright y `test-results` se publican como artefacto solo si el job falla, con retención de 7 días. El contenedor de Mongo se elimina con `if: always()`.
- La ejecución remota no se declara verde hasta que exista una corrida autorizada en GitHub. La copia limpia local y `rs.initiate()` en un replica set desechable son evidencia de reproducibilidad, no de CI remoto.

## 2026-12-05 — Curaduría 360° exclusiva de admin y catálogo patrimonial de solo lectura

- **Contexto:** la implementación separaba la curaduría 360° entre admin (configuración) e
  historiador (aprobación y publicación). Esa separación no está respaldada por el documento
  maestro del proyecto, que asigna al historiador la curaduría de textos históricos. Además,
  la pantalla de inspecciones permitía a inspector y admin crear un activo patrimonial con un
  formulario libre, sin fuente oficial.
- **Decisión:** la curaduría 360° completa es exclusiva de `admin`; se retira
  `panorama.publish` al historiador, se elimina `/curaduria/panoramas` y se retira
  `asset.manage` y `POST /api/heritage-assets`. El catálogo se carga con
  `seedHeritageAssets.js` o un importador oficial y queda de solo lectura (`asset.read`).
  El historiador conserva `content.edit`, `content.review` y `source.read` para su futura
  bandeja editorial.
- **Alternativas:** mantener al historiador como publicador 360° (descartada por contradecir
  el documento maestro); permitir alta libre de activos con fuente obligatoria (descartada
  porque la designación patrimonial no la otorga un formulario); conservar `/curaduria` como
  alias (descartada para no duplicar rutas).
- **Consecuencias:** los tests de panorama pasan a admin; los de conservación, evidencia y
  tiempo real insertan activos directamente como fixtures; se retira `CAP-19`; se crea
  `ADR-012` y se supersede D-16. La edición técnica del catálogo queda para una fase
  posterior con versionado y auditoría.
- **Enlaces:** [`ADR-012`](../infra-docs/ADR/ADR-012-curaduria-360-admin.md),
  [`RBAC`](../infra-docs/anexos/RBAC.md), [`openapi.yaml`](../infra-docs/openapi.yaml).

## 2026-12-06 — Mesa editorial del historiador con revisión por pares

- **Contexto:** `content.edit` y `content.review` existían sin API ni pantalla. El historiador
  no podía corregir una ficha publicada sin una edición administrativa sin flujo de revisión.
- **Decisión:** crear `ContentProposal` con `baseSnapshot`, estados `draft`, `submitted`,
  `approved` y `rejected`, y una API `/api/content` exclusiva del historiador. El autor no
  revisa su propuesta; otro historiador con `content.review` la aprueba o rechaza. La
  aprobación aplica solo campos editoriales, actualiza `contentReviewedAt`, exige que la ficha
  no haya cambiado (`CONTENT_STALE`) y se ejecuta en una transacción con auditoría.
- **Alternativas:** editar `Location` directamente (descartada por falta de revisión y
  auditoría); autoaprobación (descartada por eliminar la revisión por pares); dar
  `content.review` al admin (descartada para no ampliar su rol editorial).
- **Consecuencias:** nueva colección y módulo `api/content/`; la SPA incorpora `/contenido`,
  `/contenido/nuevo` y `/contenido/:id`; los reportes histórico-documentales siguen pendientes;
  la edición técnica del catálogo continúa fuera de alcance.
- **Enlaces:** [`ADR-013`](../infra-docs/ADR/ADR-013-mesa-editorial-historiador.md),
  [`RBAC`](../infra-docs/anexos/RBAC.md), [`openapi.yaml`](../infra-docs/openapi.yaml),
  [`MODELO-DATOS`](../infra-docs/anexos/MODELO-DATOS.md).

## 2026-12-06 — Reportes histórico-documentales con resolución editorial

- **Contexto:** el historiador necesitaba registrar incidencias documentales (fuente faltante,
  fecha, atribución, derechos o clasificación) sin usar la cola de conservación, que es técnica
  y pertenece al inspector.
- **Decisión:** crear `HistoricalReport` con estados `open`, `accepted`, `rejected` y
  `resolved`, y una API `/api/historical-reports` exclusiva del historiador con
  `historical.report.create` y `historical.report.review`. El autor no revisa su reporte. Un
  reporte aceptado se corrige con una `ContentProposal` vinculada; la aprobación de la propuesta
  resuelve el reporte en la misma transacción con auditoría obligatoria.
- **Alternativas:** reutilizar `Report` (descartada por mezclar conservación y documentación);
  resolver con una nota manual (descartada por no corregir la ficha ni mantener revisión por
  pares); permitir que el admin revise textos (descartada por separar la curaduría histórica del
  gobierno del sistema).
- **Consecuencias:** nueva colección y módulo `api/historical-reports/`; `ContentProposal`
  incorpora `historicalReportId`; la SPA añade `/contenido/reportes` y
  `/contenido/reportes/:id`; la aprobación sigue requiriendo replica set; no hay reapertura de
  reportes resueltos ni SLA automático.
- **Enlaces:** [`ADR-014`](../infra-docs/ADR/ADR-014-reportes-historicos-documentales.md),
  [`RBAC`](../infra-docs/anexos/RBAC.md), [`openapi.yaml`](../infra-docs/openapi.yaml),
  [`MODELO-DATOS`](../infra-docs/anexos/MODELO-DATOS.md).

## 2026-12-06 — Edición técnica versionada de activos patrimoniales

- **Contexto:** el ADR-012 retiró el alta libre y dejó el catálogo en solo lectura; una
  corrección técnica seguía dependiendo de editar el seed y volver a desplegar.
- **Decisión:** añadir `HeritageAsset.version` y `HeritageAssetVersion`; exponer
  `PATCH /api/heritage-assets/:id` con `asset.edit` (solo admin), `If-Match`, motivo ≥ 10 y
  auditoría obligatoria. `code`, `locationId`, `status`, `notes` y `createdBy` son inmutables.
  El alta sigue siendo por seed o importación oficial. La edición se ejecuta en transacción y
  crea un snapshot inmutable por versión.
- **Alternativas:** restaurar `asset.manage` para crear y editar (descartada por reabrir el alta
  libre); editar sin versionado (descartada por falta de trazabilidad); permitir que inspector o
  historiador editen el catálogo (descartada por la gobernanza administrativa del inventario).
- **Consecuencias:** nueva colección `heritageassetversions` y módulo `api/heritage-assets/`;
  la SPA añade `/admin/activos` y `/admin/activos/:id/editar`; la edición requiere replica set;
  no hay rollback ni archivo lógico desde la UI; la geometría `Polygon` se conserva sin editar.
- **Enlaces:** [`ADR-015`](../infra-docs/ADR/ADR-015-edicion-tecnica-activos.md),
  [`RBAC`](../infra-docs/anexos/RBAC.md), [`openapi.yaml`](../infra-docs/openapi.yaml),
  [`MODELO-DATOS`](../infra-docs/anexos/MODELO-DATOS.md).

## Índice de decisiones locales

| Fecha | Decisión | Detalle |
|---|---|---|
| 2026-12-04 | Configuración PM2 canónica en `infra-docs` | [projects/backend/memory/architecture_decisions.md](../projects/backend/memory/architecture_decisions.md) |
| 2026-12-05 | Reportes moderados, activos patrimoniales y notificaciones | [projects/backend/memory/architecture_decisions.md](../projects/backend/memory/architecture_decisions.md) |
| 2026-12-05 | Reportes sin GPS, adjuntos y centro de notificaciones | [projects/frontend/memory/architecture_decisions.md](../projects/frontend/memory/architecture_decisions.md) |
| 2026-12-05 | Curaduría 360° exclusiva de admin y catálogo de solo lectura | [ADR-012](../infra-docs/ADR/ADR-012-curaduria-360-admin.md) |
| 2026-12-06 | Mesa editorial: `ContentProposal`, API y revisión por pares | [ADR-013](../infra-docs/ADR/ADR-013-mesa-editorial-historiador.md) |
| 2026-12-06 | Backend de la mesa editorial | [projects/backend/memory/architecture_decisions.md](../projects/backend/memory/architecture_decisions.md) |
| 2026-12-06 | UI de la mesa editorial | [projects/frontend/memory/architecture_decisions.md](../projects/frontend/memory/architecture_decisions.md) |
| 2026-12-06 | Reportes histórico-documentales y resolución por propuesta | [ADR-014](../infra-docs/ADR/ADR-014-reportes-historicos-documentales.md) |
| 2026-12-06 | Backend de reportes histórico-documentales | [projects/backend/memory/architecture_decisions.md](../projects/backend/memory/architecture_decisions.md) |
| 2026-12-06 | UI de reportes histórico-documentales | [projects/frontend/memory/architecture_decisions.md](../projects/frontend/memory/architecture_decisions.md) |
| 2026-12-06 | Edición técnica versionada de activos patrimoniales | [ADR-015](../infra-docs/ADR/ADR-015-edicion-tecnica-activos.md) |
| 2026-12-06 | Backend de activos versionados | [projects/backend/memory/architecture_decisions.md](../projects/backend/memory/architecture_decisions.md) |
| 2026-12-06 | UI de activos versionados | [projects/frontend/memory/architecture_decisions.md](../projects/frontend/memory/architecture_decisions.md) |
| 2026-12-06 | Una sola instancia local de MongoDB en 27018 | [projects/backend/memory/architecture_decisions.md](../projects/backend/memory/architecture_decisions.md) |
| 2026-12-06 | Ajustes de coordenadas documentados en `seed:verify` | [projects/backend/memory/architecture_decisions.md](../projects/backend/memory/architecture_decisions.md) |
| 2026-12-06 | API degradada con readiness 503 sin MongoDB | [projects/backend/memory/architecture_decisions.md](../projects/backend/memory/architecture_decisions.md) |
| 2026-12-06 | Instancia estable sin watcher sobre `node_modules` | [projects/backend/memory/architecture_decisions.md](../projects/backend/memory/architecture_decisions.md) |
| 2026-12-07 | MongoDB local como servicio de Windows en 27018 | [projects/backend/memory/architecture_decisions.md](../projects/backend/memory/architecture_decisions.md) |
| 2026-12-07 | Bot de Telegram con arranque automático local | [projects/backend/memory/architecture_decisions.md](../projects/backend/memory/architecture_decisions.md) |
| 2026-12-07 | Capa de decisión y entidades de la guía turística | [projects/backend/memory/architecture_decisions.md](../projects/backend/memory/architecture_decisions.md) |
| 2026-12-07 | Small talk venezolano y Chivito técnico para roles | [projects/backend/memory/architecture_decisions.md](../projects/backend/memory/architecture_decisions.md) |
| 2026-12-07 | Camino técnico propio y frontera real por alcance del corpus | [projects/backend/memory/architecture_decisions.md](../projects/backend/memory/architecture_decisions.md) |
| 2026-12-08 | QR de check-in estable, reimprimible e invalidable | [ADR-016](../infra-docs/ADR/ADR-016-qr-checkin-estable.md) · [projects/backend/memory/architecture_decisions.md](../projects/backend/memory/architecture_decisions.md) |
| 2026-12-08 | Escáner QR con jsQR, foto y token sin TTL | [projects/frontend/memory/architecture_decisions.md](../projects/frontend/memory/architecture_decisions.md) |
| 2026-12-04 | Actualización a Angular 22 | [projects/frontend/memory/architecture_decisions.md](../projects/frontend/memory/architecture_decisions.md) |
| 2026-11-25 | Identidad Chivito y assets | [projects/frontend/memory/architecture_decisions.md](../projects/frontend/memory/architecture_decisions.md) |
| 2026-11-18 | Aplicación móvil como esqueleto | [projects/mobile/memory/architecture_decisions.md](../projects/mobile/memory/architecture_decisions.md) |
