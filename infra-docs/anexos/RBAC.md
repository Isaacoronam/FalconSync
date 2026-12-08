# Matriz de roles, capacidades y autorización — FALCONSYNC

> **Anexo técnico.** Documento de detalle subordinado a [`../SEGURIDAD.md`](../SEGURIDAD.md). Se conserva por precisión técnica; si hay contradicción, prevalece el canónico y se corrige este anexo.


| Campo | Valor |
|---|---|
| Versión | 1.8 |
| Fecha | 2026-12-06 |
| Estado | Autorización por capacidades aplicada a conservación, reportes, notificaciones, tiempo real, mesa editorial, reportes histórico-documentales y edición técnica de activos. D-18 a D-20, D-22 y la parte de evidencia de D-23 siguen pendientes; D-24 a D-36 aceptadas entre el 2026-11-20 y el 2026-12-06. |
| Documentos relacionados | [`REQUISITOS.md`](../REQUISITOS.md), [`PLAN-IMPLEMENTACION.md`](../archivo/PLAN-IMPLEMENTACION.md), [`SEGURIDAD.md`](../SEGURIDAD.md) |

> La autorización se aplica en el servidor. Un guard de Angular solo mejora la experiencia;
> nunca es el control de acceso. Ocultar un botón no impide invocar la API.

## 1. Roles

| Rol de sistema | Etiqueta visible | Propósito | Estado |
|---|---|---|---|
| `user` | Turista | Consulta, check-in y aporte de evidencia a reportes abiertos del personal. | Vigente |
| `historian` | Historiador | Historia, fuentes y contenido editorial; sin curaduría 360°. | Rol asignable; mesa editorial implementada con `content.edit` y `content.review` |
| `inspector` | Inspector | Triaje, inspección, hallazgos e intervenciones sobre activos ya inventariados. | Rol asignable; no crea activos ni publica 360° |
| `admin` | Administrador | Cuentas, roles, catálogo oficial, curaduría 360°, moderación y auditoría. | Vigente |

El catálogo se limita a cuatro roles. No se crea un rol `tourist`: “Turista” es la etiqueta
de `user`.

## 2. Catálogo de capacidades

| ID | Capacidad | Descripción |
|---|---|---|
| CAP-01 | `report.create` | Crear un reporte propio con evidencia opcional. |
| CAP-02 | `report.read.own` | Leer los reportes propios y su historial. |
| CAP-03 | `report.read.all` | Leer reportes de terceros para triaje. |
| CAP-04 | `report.triage` | Aceptar, rechazar o cerrar un reporte con motivo. |
| CAP-05 | `inspection.create` | Crear y planificar una inspección. |
| CAP-06 | `inspection.read.assigned` | Leer inspecciones asignadas. |
| CAP-07 | `inspection.read.audit` | Leer metadatos y eventos de inspección para auditoría, sin evidencia binaria. |
| CAP-08 | `inspection.execute` | Iniciar, ejecutar y enviar una inspección asignada. |
| CAP-09 | `inspection.review` | Revisar una inspección enviada y confirmar severidad. |
| CAP-10 | `inspection.close` | Cerrar una inspección revisada con intervención verificada o justificación. |
| CAP-11 | `finding.propose` | Añadir hallazgos y severidad propuesta. |
| CAP-12 | `finding.confirm` | Confirmar, descartar o reabrir hallazgos y severidad. |
| CAP-13 | `intervention.propose` | Proponer una intervención. |
| CAP-14 | `intervention.verify` | Verificar una intervención ejecutada por otra persona. |
| CAP-15 | `evidence.upload` | Subir evidencia privada al recurso autorizado. |
| CAP-16 | `evidence.read.assigned` | Leer evidencia de un recurso asignado. |
| CAP-17 | `evidence.read.audit` | Leer metadatos y registro de acceso, no el binario, para auditoría. |
| CAP-18 | `asset.read` | Consultar activos patrimoniales del catálogo oficial. |
| CAP-20 | `content.edit` | Editar historia, fuentes y contenido editorial. |
| CAP-21 | `content.review` | Revisar y aprobar contenido editorial. |
| CAP-22 | `account.manage` | Gestionar cuentas, roles y estado. |
| CAP-23 | `audit.read` | Consultar auditoría y eventos de dominio. |
| CAP-24 | `source.read` | Consultar el registro de fuentes RAG. |
| CAP-25 | `source.manage` | Registrar, versionar y retirar fuentes RAG, y ejecutar la ingesta CLI. |
| CAP-26 | `panorama.publish` | Aprobar y publicar panoramas 360°. Exclusiva de admin. |
| CAP-27 | `panorama.manage` | Crear y gestionar la configuración técnica de panoramas. Exclusiva de admin. |
| CAP-28 | `break_glass.inspection` | Excepción temporal y auditada para una acción de inspección. |
| CAP-29 | `notification.read.own` | Leer y marcar notificaciones propias. |
| CAP-30 | `realtime.connect` | Abrir una conexión Socket.IO autenticada. |
| CAP-31 | `assistant.tourist` | Usar la guía turística. |
| CAP-32 | `assistant.inspection` | Usar el asistente técnico de inspección. |
| CAP-33 | `report.evidence.contribute` | Consultar reportes abiertos de historiadores e inspectores y aportarles evidencia, sin leer la evidencia existente. |
| CAP-34 | `report.evidence.attach` | Adjuntar evidencia al reporte propio (historiador, inspector o admin) sin acceder a la evidencia de reportes ajenos. |
| CAP-35 | `report.delete` | Eliminar lógicamente cualquier reporte con motivo y restaurarlo. Exclusiva de admin. |
| CAP-36 | `historical.report.create` | Crear y editar reportes histórico-documentales sobre fichas publicadas. Exclusiva de historiador. |
| CAP-37 | `historical.report.review` | Aceptar o rechazar reportes histórico-documentales de otro historiador. Exclusiva de historiador. |
| CAP-38 | `asset.edit` | Corregir la ficha técnica de un activo con motivo, versión y auditoría. Exclusiva de admin. |

> **CAP-19 `asset.manage` retirada el 2026-12-05.** El catálogo patrimonial no se crea desde
> la aplicación: se carga desde una fuente oficial mediante `seedHeritageAssets.js` o un
> importador controlado. Ningún rol puede declarar un activo nuevo desde la web.

## 3. Matriz rol × capacidad

| Capacidad | Visitante | `user` | `historian` | `inspector` | `admin` |
|---|---:|---:|---:|---:|---:|
| CAP-01 `report.create` | No | No | Sí | Sí | Sí |
| CAP-02 `report.read.own` | No | No | Sí | Sí | Sí |
| CAP-03 `report.read.all` | No | No | No | Sí | No |
| CAP-04 `report.triage` | No | No | No | Sí | No |
| CAP-05 `inspection.create` | No | No | No | Sí | No |
| CAP-06 `inspection.read.assigned` | No | No | No | Sí | No |
| CAP-07 `inspection.read.audit` | No | No | No | No | Sí, solo metadatos |
| CAP-08 `inspection.execute` | No | No | No | Sí, asignada | No |
| CAP-09 `inspection.review` | No | No | No | Sí, asignada y distinta del emisor | No |
| CAP-10 `inspection.close` | No | No | No | Sí, revisada | No |
| CAP-11 `finding.propose` | No | No | No | Sí, asignada | No |
| CAP-12 `finding.confirm` | No | No | No | Sí, como revisor | No |
| CAP-13 `intervention.propose` | No | No | No | Sí | No |
| CAP-14 `intervention.verify` | No | No | No | Sí, distinto del ejecutor | No |
| CAP-15 `evidence.upload` | No | No | No | Sí, a su recurso | No |
| CAP-16 `evidence.read.assigned` | No | No | Sí, a su reporte | Sí, asignada | No |
| CAP-17 `evidence.read.audit` | No | No | No | No | Sí, metadatos y accesos |
| CAP-18 `asset.read` | Sí, datos públicos | Sí | Sí | Sí | Sí |
| CAP-20 `content.edit` | No | No | Sí | No | No |
| CAP-21 `content.review` | No | No | Sí | No | No |
| CAP-22 `account.manage` | No | No | No | No | Sí |
| CAP-23 `audit.read` | No | No | No | No | Sí |
| CAP-24 `source.read` | No | No | Sí | Sí | Sí |
| CAP-25 `source.manage` | No | No | No | No | Sí |
| CAP-26 `panorama.publish` | No | No | No | No | Sí |
| CAP-27 `panorama.manage` | No | No | No | No | Sí |
| CAP-28 `break_glass.inspection` | No | No | No | No | Excepcional |
| CAP-29 `notification.read.own` | No | Sí | Sí | Sí | Sí |
| CAP-30 `realtime.connect` | No | Sí | Sí | Sí | Sí |
| CAP-31 `assistant.tourist` | Sí, con rate limit | Sí | Sí | Sí | Sí |
| CAP-32 `assistant.inspection` | No | No | Consulta | Sí | Consulta |
| CAP-33 `report.evidence.contribute` | No | Sí, solo reportes abiertos del personal | No | No | No |
| CAP-34 `report.evidence.attach` | No | No | Sí, a su reporte | Sí, a su reporte | Sí, a su reporte |
| CAP-35 `report.delete` | No | No | No | No | Sí |
| CAP-36 `historical.report.create` | No | No | Sí | No | No |
| CAP-37 `historical.report.review` | No | No | Sí | No | No |
| CAP-38 `asset.edit` | No | No | No | No | Sí |

Notas:

- “Sí, asignada” exige pertenencia al recurso, no solo el rol.
- “Consulta” del historiador en el asistente técnico es lectura de fuentes; no confirma
  severidad ni cierra inspecciones.
- El catálogo patrimonial es de solo lectura desde la aplicación. Los activos se cargan con
  `seedHeritageAssets.js` o un importador con fuente oficial; ni inspector ni admin pueden
  declarar un activo nuevo desde la web (D-33).
- La curaduría 360° completa —crear, configurar, aprobar, publicar y archivar— es exclusiva
  de admin (`panorama.manage` y `panorama.publish`). El historiador no accede a
  `/admin/panoramas` ni a `/curaduria/panoramas` (D-33).
- `content.edit` y `content.review` pertenecen al historiador. Una propuesta editorial solo
  la revisa otro historiador: el autor no puede aprobar ni rechazar la suya. El admin y el
  inspector no acceden a `/api/content` ni a `/contenido` (D-34).
- `historical.report.create` y `historical.report.review` pertenecen al historiador. El autor
  no revisa su reporte; el admin y el inspector reciben `403`. Un reporte aceptado se corrige
  con una propuesta editorial y la aprobación de la propuesta lo resuelve (D-35).
- `asset.edit` es exclusivo de admin. El alta sigue siendo por seed o importación oficial; la
  edición crea `HeritageAssetVersion` y no cambia `code`, `locationId`, `status` ni `notes`
  (D-36). Inspector y historiador solo consultan el catálogo.
- `source.manage` sigue siendo exclusivo de admin. El historiador valida y propone con
  `source.read`; la ingesta CLI se ejecuta con un actor que tenga `source.manage` y queda
  auditada (D-27).
- `assistant.inspection` no usa datos de inspección, evidencia ni reportes en v1; solo fuentes
  A/B/C técnicas.
- El turista dejó de tener historial de reportes: `report.read.own` y `evidence.read.assigned`
  se retiraron de `user`. Para colaborar usa `report.evidence.contribute`, que solo permite
  listar reportes abiertos de `historian` o `inspector` y adjuntar evidencia sin leer la
  evidencia existente.
- La evidencia ciudadana se adjunta directamente tras el análisis de seguridad; no requiere
  aprobación previa. El reporte admite como máximo 10 evidencias en total.
- `historian` recibe `evidence.read.assigned` para consultar la evidencia de sus propios
  reportes y `report.evidence.attach` para subir archivos solo a sus reportes. `evidence.upload`
  sigue reservada al inspector para inspecciones e intervenciones.
- `admin` puede adjuntar evidencia a sus propios reportes con `report.evidence.attach`, pero
  no listar ni descargar la evidencia de reportes ajenos: el servicio responde `404`.
- `report.delete` es exclusiva de admin. El borrado es lógico, exige motivo y `If-Match`, y
  conserva evidencia, eventos e inspecciones para auditoría.
- Las notificaciones se persisten antes de emitirse por Socket.IO. El correo de un reporte
  nuevo se envía a inspectores y admins activos, excluyendo al autor; un fallo SMTP no revierte
  la operación.

## 4. Reglas de autorización por recurso

| Recurso | Regla |
|---|---|
| Reporte | Dueño, inspector con `report.read.all` o admin con `audit.read` (solo metadatos y eventos; sin descripción, identidad del reportante ni GPS). El turista con `report.evidence.contribute` solo ve una proyección segura de reportes abiertos de historiadores e inspectores. |
| Inspección | Inspector/revisor asignado o admin con `inspection.read.audit` (solo metadatos y eventos; sin alcance, hallazgos ni intervenciones). |
| Hallazgo | Pertenece a una inspección; hereda su autorización. |
| Intervención | Pertenece a una inspección; el ejecutor no puede verificarla. |
| Evidencia | Se autoriza por `ownerType` + `ownerId`; nunca por URL pública. |
| Notificación | Solo el `userId` destinatario. |
| Conversación | Solo el `userId` dueño; admin solo metadatos de auditoría. |
| Panorama público | Solo `published` + `visibility=public`; se sirve por `/api/panoramas` y por la ficha del POI publicado. |
| Panorama de inspección | Nunca se expone por la API turística; solo lo gestiona admin con `panorama.manage`. |
| Activo patrimonial | Lectura pública de los activos cargados desde el catálogo oficial; datos técnicos internos. No hay alta libre. |

Reglas adicionales:

- Un inspector no puede revisar su propia inspección. La única excepción es
  `break_glass.inspection`, con motivo, aprobador, vigencia y evento.
- Cada inspección exige al crearla un revisor activo distinto del inspector; solo ese revisor
  puede revisarla y cerrarla.
- Un inspector no puede verificar una intervención que él mismo ejecutó.
- Solo el inspector asignado puede iniciar una intervención y solo su ejecutor puede
  completarla.
- Un admin no puede usar su rol para inspeccionar, confirmar severidad ni cerrar una
  inspección. Si necesita una excepción, usa `break-glass`.
- El historiador no puede aprobar diagnósticos técnicos ni modificar severidades.
- Solo la administración puede crear, aprobar, publicar o archivar panoramas turísticos y de
  inspección; la curaduría 360° no se comparte con el historiador.
- El historiador no puede crear, editar, publicar ni consultar la curaduría 360°.
- El turista no accede a recursos internos ni a evidencia de terceros.

## 5. Mapa de endpoints y capacidades

### 5.1 Endpoints vigentes

| Método y ruta | Acceso | Regla |
|---|---|---|
| `POST /api/auth/register`, `/login`, `/refresh`, `/logout` | Público o cookie | Sin cambio. |
| `GET /api/auth/me` | Autenticado | Usuario actual. |
| `GET /api/locations`, `/near`, `/:slug` | Público | Catálogo publicado. |
| `POST /api/check-ins` | `user` autenticado | Check-in turístico, separado de conservación. |
| `GET/PATCH /api/profile/me`, `/avatar`, `/check-ins` | Dueño | Recurso privado. |
| `GET /api/panoramas`, `/:id`, `/:id/image`, `/:id/thumbnail` | Público | Solo `published` + `visibility=public`; el resto responde `404`. |
| `GET /api/heritage-assets` | Público | Activos activos del catálogo oficial; `POST` retirado. |
| `GET /api/heritage-assets/:id` | Público | Detalle de un activo vigente. |
| `GET /api/heritage-assets/:id/versions` | `asset.edit` o `audit.read` | Admin; snapshots inmutables y motivo. |
| `PATCH /api/heritage-assets/:id` | `asset.edit` | Admin; `If-Match`, motivo ≥ 10, versión y auditoría. |
| `/api/admin/panoramas*` | `panorama.manage` | Solo admin. Gestiona creación, configuración, aprobación, publicación y archivo de panoramas turísticos y de inspección. |
| `/api/admin/*` | `admin` | Se amplía con roles, estado y fuentes. |
| `/api/adventures/*` | Público/autenticado | Compatibilidad heredada. |

### 5.2 Endpoints implementados del dominio

| Método y ruta | Capacidad | Regla de recurso |
|---|---|---|
| `POST /api/reports` | `report.create` | Solo `historian`, `inspector` o `admin`; evidencia opcional. |
| `GET /api/reports/mine` | `report.read.own` | Solo propios; el turista recibe `403`. |
| `GET /api/reports/evidence-queue` | `report.evidence.contribute` | Solo reportes abiertos de `historian` o `inspector`, con proyección segura y paginada. |
| `GET /api/reports/evidence-queue/:id` | `report.evidence.contribute` | Mismo filtro; `404` si el reporte no es elegible. |
| `GET /api/reports/admin` | `report.delete` | Admin; proyección de auditoría paginada y filtro `deleted`. |
| `GET /api/reports/:id` | `report.read.own` o `report.read.all` | Dueño o inspector autorizado; el turista recibe `403`; el admin recibe auditoría. |
| `DELETE /api/reports/:id` | `report.delete` | Admin; motivo obligatorio y `If-Match`; borrado lógico. |
| `POST /api/reports/:id/restore` | `report.delete` | Admin; restaura un reporte de la papelera. |
| `PATCH /api/reports/:id/triage` | `report.triage` | Inspector; motivo obligatorio. |
| `POST /api/reports/:id/convert` | `report.triage` | Idempotente; crea inspección. |
| `GET /api/inspections` | `inspection.read.assigned` o `inspection.read.audit` | Bandeja filtrada por asignación. |
| `POST /api/inspections` | `inspection.create` | Inspector. |
| `GET /api/inspections/:id` | `inspection.read.assigned` o `inspection.read.audit` | Asignado o auditoría. |
| `POST /api/inspections/:id/start` | `inspection.execute` | Asignado. |
| `POST /api/inspections/:id/submit` | `inspection.execute` | Asignado; exige hallazgo o “sin hallazgos”. |
| `POST /api/inspections/:id/review` | `inspection.review` | Revisor distinto del emisor. |
| `POST /api/inspections/:id/close` | `inspection.close` | Intervención verificada o justificación. |
| `POST /api/inspections/:id/findings` | `finding.propose` | Asignado. |
| `PATCH /api/inspections/:id/findings/:findingId` | `finding.confirm` | Revisor. |
| `POST /api/inspections/:id/interventions` | `intervention.propose` | Inspector. |
| `PATCH /api/interventions/:id` | `intervention.verify` | Distinto del ejecutor. |
| `POST /api/evidence` | `evidence.upload`, `report.evidence.contribute` o `report.evidence.attach` | Alcance del recurso; el turista solo puede adjuntar a un reporte abierto de historiador o inspector y nunca a inspecciones o intervenciones. |
| `GET /api/evidence` | `evidence.read.assigned`, `evidence.read.audit` o `report.evidence.attach` | Alcance por propietario; `404` si el actor no puede leer ese recurso. |
| `GET /api/evidence/:id` | `evidence.read.assigned` o `evidence.read.audit` | Registro de acceso; el turista recibe `403`. |
| `PATCH /api/admin/users/:id/role` | `account.manage` | Reautenticación; protecciones. |
| `PATCH /api/admin/users/:id/status` | `account.manage` | Reautenticación; protecciones. |
| `POST /api/admin/users/:id/revoke-sessions` | `account.manage` | Revoca sesiones. |

### 5.3 Endpoints de notificaciones y tiempo real

| Método y ruta | Capacidad | Regla de recurso |
|---|---|---|
| `POST /api/realtime/ticket` | `realtime.connect` | Ticket de 60 s y un solo uso; se envía en el handshake de Socket.IO, nunca en query string. |
| `GET /api/realtime/notifications` | `notification.read.own` | Solo propias, paginadas por cursor. |
| `GET /api/realtime/notifications/unread-count` | `notification.read.own` | Contador propio. |
| `PATCH /api/realtime/notifications/:id/read` | `notification.read.own` | Solo propias; `updated=false` si no existe o ya estaba leída. |
| `POST /api/realtime/notifications/read-all` | `notification.read.own` | Marca todas las propias. |

### 5.4 Endpoints de la mesa editorial

| Método y ruta | Capacidad | Regla de recurso |
|---|---|---|
| `GET /api/content` | `content.edit`, `content.review` | `scope=mine` devuelve las propias; `scope=review` las enviadas por otros. |
| `GET /api/content/targets` | `content.edit` | POI publicados seleccionables para una propuesta. |
| `GET /api/content/targets/:id` | `content.edit` | Snapshot editorial actual de la ficha. |
| `GET /api/content/:id` | `content.edit`, `content.review` | Autor o historiador revisor. |
| `POST /api/content` | `content.edit` | Crea un borrador con snapshot y campos propuestos. |
| `PATCH /api/content/:id` | `content.edit` | Solo autor, estado `draft` o `rejected`; exige `If-Match`. |
| `POST /api/content/:id/submit` | `content.edit` | Solo autor; exige cambios, resumen ≥ 10 y `If-Match`. |
| `POST /api/content/:id/review` | `content.review` | Revisor distinto del autor; exige `If-Match`; aplica o rechaza. |
| `GET /api/historical-reports` | `historical.report.create`, `historical.report.review` | `scope=mine` devuelve las propias; `scope=review` las abiertas ajenas y las revisadas por el actor; filtros por estado, categoría y prioridad. |
| `GET /api/historical-reports/:id` | `historical.report.create`, `historical.report.review` | Autor o historiador con capacidad de revisión. |
| `POST /api/historical-reports` | `historical.report.create` | POI publicado; categoría, prioridad y hasta 5 fuentes URL. |
| `PATCH /api/historical-reports/:id` | `historical.report.create` | Solo autor, estado `open` o `rejected`; exige `If-Match`; un rechazado vuelve a `open`. |
| `POST /api/historical-reports/:id/review` | `historical.report.review` | Revisor distinto del autor; `accept` o `reject`; exige `If-Match`. |

### 5.5 Endpoints planificados

| Método y ruta | Capacidad | Regla de recurso |
|---|---|---|
| `POST /api/assistant/inspection/query` | `assistant.inspection` | Historiador, inspector o admin en consulta. |
| `GET /api/sources` | `source.read` | Registro en solo lectura para historiador, inspector y admin. |
| `GET /api/admin/sources` | `source.manage` | Registro completo para administración. |

## 6. Estado de implementación

| Elemento | Estado | Evidencia |
|---|---|---|
| Catálogo de cuatro roles | Implementado | `User.js`, `USER_ROLES` |
| Cambio de rol con reautenticación | Implementado | `PATCH /api/admin/users/:id/role` |
| Cambio de estado con reautenticación | Implementado | `PATCH /api/admin/users/:id/status` |
| Revocación de sesiones | Implementado | `POST /api/admin/users/:id/revoke-sessions` |
| Protección del último admin | Implementado | `LAST_ADMIN_PROTECTED` |
| Prohibición de autodegradación/autodesactivación | Implementado | `SELF_DEMOTION_FORBIDDEN`, `SELF_DEACTIVATION_FORBIDDEN` |
| Auditoría obligatoria con compensación | Implementado; las sesiones revocadas no se restauran | `recordAudit({ required: true })` |
| Verificación de roles | Implementado | `npm run verify:roles` |
| Pruebas de autorización | Implementado | `test/roles.test.js` y `test/authorization.test.js`; aislamiento de conservación en `test/conservation.test.js` |
| UI de gestión | Implementado | Diálogo de rol, estado y revocación; E2E `admin-users.spec.ts` |
| `requireAnyCapability` y matriz rol-capacidad | Implementado para rutas actuales de conservación | `services/authorizationService.js`; los roles desconocidos fallan cerrados |
| Reportes de conservación | Implementado | `user` solo aporta evidencia a reportes abiertos del personal; `report.create` para `historian`, `inspector` y `admin`; destino único; GPS solo heredado; Telegram valida la misma capacidad y oculta el historial al turista |
| Adjuntos al crear un reporte | Implementado | `report.evidence.attach`; el formulario web sube hasta 10 imágenes o PDF después de crear el reporte |
| Borrado lógico de reportes | Implementado | `report.delete`; `DELETE /api/reports/:id` y `POST /api/reports/:id/restore`; eventos `report.deleted` y `report.restored` |
| Notificaciones persistidas y Socket.IO | Implementado | `Notification`, `notificationService`, `socketServer`, ticket de 60 s y `test/realtime.test.js` |
| Correo de nuevos reportes | Implementado best-effort | Inspectores y admins activos, excluyendo al autor; el fallo SMTP no revierte el reporte |
| Lectura de reportes e inspecciones para auditoría | Implementado con proyección reducida | `getReport`, `listInspections`, `getInspection`; sin contenido sensible |
| Revisor asignado distinto del inspector | Implementado | Validación en creación/conversión y revisión/cierre |
| Aislamiento de inspección e intervención | Implementado | ID del inspector/revisor/executor verificado en servicios |
| `panorama.publish` / `panorama.manage` | Implementado; ambos exclusivos de admin | `adminPanoramaRoutes.js`, `panoramaService.js`; `test/panorama.test.js` verifica que el historiador recibe 403 |
| API pública 360 y curaduría | Implementado | `/api/panoramas`, `/api/admin/panoramas`, galería, visor y panel admin; E2E `panoramas.spec.ts` |
| Catálogo patrimonial de solo lectura | Implementado | `GET /api/heritage-assets`; alta retirada; `seedHeritageAssets.js` carga los 10 activos |
| Mesa editorial del historiador | Implementado | `ContentProposal`, `/api/content`, `/contenido`; `test/content.test.js` y E2E `content.spec.ts` |
| Revisión por pares del contenido | Implementado | El autor no revisa su propuesta; `SELF_REVIEW_FORBIDDEN`; obsolescencia con `CONTENT_STALE` |
| Reportes histórico-documentales | Implementado | `HistoricalReport`, `/api/historical-reports`, `/contenido/reportes`; `test/historicalReports.test.js` y E2E `historical-reports.spec.ts` |
| Resolución de reportes por propuesta | Implementado | `ContentProposal.historicalReportId`; `resolveHistoricalReportForProposal` en la transacción de aprobación |
| Edición técnica versionada de activos | Implementado | `HeritageAsset.version`, `HeritageAssetVersion`, `/api/heritage-assets/:id` y `/admin/activos`; `test/heritageAssets.test.js` y E2E `admin-assets.spec.ts` |
| `assistant.inspection` para admin | Implementado | El admin puede consultar Chivito técnico; el corpus actual es S-002/S-024/S-025 y se abstiene fuera de esos temas |
| `break_glass.inspection` | No concedida | Denegada hasta implementar motivo, aprobador, vigencia y auditoría |

Antes de desplegar, `npm run verify:roles` debe confirmar que no hay cuentas con valores
fuera del catálogo y que existe un administrador activo.

## 7. Protecciones administrativas

| Protección | Regla | Error |
|---|---|---|
| Último admin | No se puede degradar ni desactivar al último `admin` activo. | `LAST_ADMIN_PROTECTED` |
| Autodegradación | Un admin no puede quitarse su propio rol. | `SELF_DEMOTION_FORBIDDEN` |
| Autodesactivación | Un admin no puede desactivar su propia cuenta. | `SELF_DEACTIVATION_FORBIDDEN` |
| Reautenticación | Cambios de rol, estado o revocación exigen contraseña actual. | `REAUTHENTICATION_REQUIRED` |
| Revocación | Todo cambio sensible incrementa `tokenVersion`. | `SESSION_REVOKED` |
| Auditoría | El evento se registra antes de confirmar la operación. | `AUDIT_REQUIRED` |
| Break-glass | Motivo, aprobador, vigencia y evento obligatorios. | `BREAK_GLASS_DENIED` |

## 8. Matriz de pruebas de autorización

### 8.1 Permitido / denegado

| Caso | Rol | Resultado esperado |
|---|---|---|
| Crear reporte propio | `user` | 403 |
| Crear reporte propio | `inspector` | 201 |
| Leer reporte propio | `user` | 403 |
| Leer reporte ajeno | `user` | 403 |
| Subir evidencia a reporte propio | `user` | 403 |
| Listar reportes abiertos del personal | `user` | 200, solo proyección segura |
| Aportar evidencia a reporte de historiador o inspector | `user` | 202 |
| Aportar evidencia a reporte de admin, turista, rechazado o cerrado | `user` | 404 |
| Aportar evidencia a inspección o intervención | `user` | 404 |
| Aportar evidencia con el cupo de 10 lleno | `user` | 409 `EVIDENCE_LIMIT_REACHED` |
| Leer evidencia de su reporte | `historian` dueño | 200 |
| Leer evidencia aportada por un turista | `user` aportante | 403 |
| Triar reporte | `historian` | 403 |
| Triar reporte | `inspector` | 200 |
| Confirmar severidad | `historian` | 403 |
| Confirmar severidad | `inspector` revisor | 200 |
| Revisar inspección propia | `inspector` emisor | 403 |
| Cerrar sin intervención verificada | `inspector` | 409 `INVALID_TRANSITION` |
| Ver evidencia asignada | `inspector` asignado | 200 |
| Ver evidencia ajena | `inspector` no asignado | 403/404 |
| Ver evidencia binaria | `admin` | 403; solo metadatos/auditoría |
| Cambiar rol | `admin` | 200 con reautenticación |
| Degradar último admin | `admin` | 409 `LAST_ADMIN_PROTECTED` |
| Autodegradarse | `admin` | 409 `SELF_DEMOTION_FORBIDDEN` |
| Gestionar cuentas | `inspector` | 403 |
| Editar contenido editorial | `inspector` | 403 |
| Editar contenido editorial | `historian` | 200 |
| Crear propuesta editorial | `historian` | 201 |
| Crear propuesta editorial | `admin` o `inspector` | 403 |
| Revisar la propuesta propia | `historian` autor | 403 `SELF_REVIEW_FORBIDDEN` |
| Aprobar la propuesta de otro historiador | `historian` revisor | 200 y aplica a la ficha |
| Aprobar una propuesta con la ficha cambiada | `historian` revisor | 409 `CONTENT_STALE` |
| Crear reporte histórico-documental | `historian` | 201 |
| Crear reporte histórico-documental | `admin` o `inspector` | 403 |
| Revisar el reporte documental propio | `historian` autor | 403 `SELF_REVIEW_FORBIDDEN` |
| Aceptar el reporte documental de otro | `historian` revisor | 200 |
| Vincular propuesta a reporte rechazado | `historian` | 409 `HISTORICAL_REPORT_NOT_LINKABLE` |
| Vincular propuesta a otro POI | `historian` | 409 `HISTORICAL_REPORT_LOCATION_MISMATCH` |
| Aprobar propuesta vinculada a reporte aceptado | `historian` revisor | 200 y reporte `resolved` |
| Editar activo con motivo y versión | `admin` | 200, versión +1 y snapshot |
| Editar activo | `inspector` o `historian` | 403 |
| Editar activo sin motivo | `admin` | 422 |
| Editar activo con versión desactualizada | `admin` | 409 `VERSION_CONFLICT` |
| Declarar UNESCO sin fuente | `admin` | 422 `UNESCO_SOURCE_REQUIRED` |
| Consultar versiones de un activo | `inspector` | 403 |
| Inspeccionar por defecto | `admin` | 403 |
| Entrar a sala Socket.IO ajena | `user` | Conexión/evento denegado |
| Reutilizar ticket realtime | Cualquiera | 401 |
| Consultar asistente técnico | `user` | 403 |
| Consultar asistente turístico | Visitante | 200 con rate limit |
| Crear activo patrimonial desde la web | `inspector` o `admin` | 404; ruta retirada |
| Crear panorama | `admin` | 201 con `panorama.manage` |
| Crear panorama | `historian` | 403 |
| Aprobar panorama turístico | `admin` | 200 |
| Aprobar panorama turístico | `historian` | 403 |
| Aprobar sin derechos completos | `admin` | 409 `RIGHTS_INCOMPLETE` |
| Ver panorama de inspección en curaduría | `historian` | 403 |
| Gestionar panorama de inspección | `admin` | 200 |
| Editar panorama | `historian` | 403 |

### 8.2 IDOR y aislamiento

- `user` A no lee reportes, evidencia, notificaciones ni conversaciones de `user` B. Tampoco
  conserva el historial de sus propios reportes: esa lectura quedó reservada al personal.
- `inspector` A no lee la inspección asignada a `inspector` B.
- `historian` no lee evidencia de inspección.
- `admin` no lee el binario de evidencia por su rol; solo auditoría.
- Un cliente Socket.IO no entra en `user:<otro>`, `role:inspector` sin ser inspector ni
  `inspection:<id>` sin asignación.
- Un ticket de realtime expira, se consume una vez y no se acepta en query string.
- Un panorama de inspección no aparece en `/api/panoramas`.
- El historiador recibe `403` al consultar o intentar una transición sobre cualquier panorama
  en la API administrativa; la curaduría 360° es exclusiva de admin.
- En la mesa editorial, el autor edita su borrador; cualquier historiador con
  `content.review` puede leer las propuestas enviadas o ya revisadas, pero no los borradores
  ajenos. Solo uno distinto del autor aprueba o rechaza. El admin y el inspector reciben
  `403`.
- La administración puede aprobar, publicar y archivar panoramas turísticos y de inspección;
  el sistema sigue exigiendo derechos completos y deja auditoría.
- En los reportes histórico-documentales, el autor ve los suyos y cualquier historiador con
  `historical.report.review` puede leer la cola por ID; la bandeja `review` solo lista los
  abiertos ajenos y los que el actor ya revisó. El admin y el inspector reciben `403`.
- En la edición técnica de activos, solo admin con `asset.edit` puede escribir; inspector,
  historiador y turista reciben `403`. El código, el vínculo al POI y el estado no se cambian
  desde el PATCH; cada edición deja un snapshot y auditoría.

## 9. Frontend

- `auth.service.ts` expone `isHistorian`, `isInspector`, `canReadOwnReports()`,
  `canContributeEvidence()`, `canUploadEvidence()`, `canManagePanoramas()`,
  `canEditContent()`, `canReviewContent()` y las comprobaciones de administración.
- `capability.guard.ts` y `auth.guard.ts` protegen rutas; no sustituyen al servidor.
  `curatorGuard` y `/curaduria/panoramas` se retiraron: la curaduría 360° vive solo en
  `/admin/panoramas`, protegida por `adminGuard`.
- `/admin` queda para admin; `/inspecciones` para inspector/revisor; `/contenido` para el
  historiador; `/contenido/reportes` y `/contenido/reportes/:id` para su cola documental;
  `/admin/activos` y `/admin/activos/:id/editar` para la edición técnica versionada;
  `/reportes` queda para `historian`, `inspector` o `admin`; `/evidencias` es el acceso del
  turista para aportar evidencia a reportes abiertos del personal.
- El menú y los botones se ocultan por capacidad, pero la API vuelve a verificar.
- Los mensajes de denegación no revelan la existencia de recursos ajenos.

## 10. Decisiones pendientes

| ID | Decisión | Impacto |
|---|---|---|
| D-09 | Replica set de un nodo para transacciones. | Cierre atómico y eventos. |
| D-13 | `/admin` separado de `/inspecciones`. | Ya propuesto; confirmar. |
| D-15 | Admin no es inspector implícito. | Ya propuesto; confirmar. |
| D-16 | ~~`asset.manage` para inspector y admin.~~ | **Reemplazada por D-33:** se retira el alta libre de activos. |
| D-17 | Identidad del reportante visible a inspector/revisor, nunca pública. | Privacidad y triaje. |
| D-18 | Audio e idiomas condicionales. | Contenido 360°. |
| D-33 | Curaduría 360° exclusiva de admin y catálogo patrimonial de solo lectura. | Aceptada el 2026-12-05; retira `asset.manage`, `/curaduria/panoramas` y la publicación 360° del historiador. |
| D-34 | Mesa editorial del historiador con revisión por pares. | Aceptada el 2026-12-06 por ADR-013; `content.edit` y `content.review` implementadas. |
| D-35 | Reportes histórico-documentales con cola propia y resolución por propuesta editorial. | Aceptada el 2026-12-06 por ADR-014; `historical.report.create` y `historical.report.review` implementadas. |
| D-36 | Edición técnica versionada de activos patrimoniales. | Aceptada el 2026-12-06 por ADR-015; `asset.edit`, `HeritageAsset.version` y `HeritageAssetVersion` implementados. |
