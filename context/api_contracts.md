# Contratos HTTP

La API usa el prefijo `/api`. Esta lista es un índice de las rutas registradas; los
controladores y validadores son la referencia para payloads, errores y permisos.

| Prefijo | Uso | Rutas principales |
|---|---|---|
| `/api/health` | Estado de API y conexión a base de datos | `GET /` |
| `/api/auth` | Registro con verificación, inicio/cierre de sesión, refresh, cambio de contraseña y eliminación de cuenta | `POST /register`, `/resend-verification`, `/verify-email`, `/consent`, `/login`, `/refresh`, `/logout`, `/change-password`, `/delete-account`; `GET /me` |
| `/api/legal` | Documentos legales versionados y consentimiento | `GET /documents`, `/documents/:slug`, `/status`; `POST /accept` |
| `/api/locations` | Catálogo público | `GET /`, `/near`, `/:slug` |
| `/api/check-ins` | Registrar una visita | `POST /` |
| `/api/profile` | Perfil, avatar, check-ins y fotos privadas | `GET/PATCH /me`, rutas `/avatar` y `/check-ins` |
| `/api/admin` | Administración de POI, usuarios, QR, auditoría y evidencia de consentimiento | Restringido a administradores |
| `/api/adventures` | API heredada de recorridos | `GET /`, `/:slug` y `/:slug/progress` |
| `/api/heritage-assets` | Activos patrimoniales | `GET /` público; `POST /` con `asset.manage` |
| `/api/reports` | Reportes de conservación | `POST /`; `GET /mine`, `/queue`, `/evidence-queue`, `/evidence-queue/:id`, `/:id`; `PATCH /:id/triage`; `POST /:id/convert` |
| `/api/inspections` | Inspecciones de campo | `GET /`, `/inspectors`, `/:id`; `POST /`, `/:id/start`, `/resume`, `/findings`, `/submit`, `/review`, `/close`, `/:id/interventions` |
| `/api/interventions` | Transiciones de intervenciones | `PATCH /:id` |
| `/api/evidence` | Evidencia privada con autorización por recurso | `POST /`, `GET /`, `GET /:id` |
| `/api/assistant` | Guía turística y apoyo técnico RAG | `GET /status`, `POST /tourist/query`, `POST /inspection/query` |
| `/api/channels` | Vinculación de canales externos (Telegram) | `GET /telegram`, `POST /telegram/link-code`, `DELETE /telegram` |
| `/api/sources` | Metadatos de las fuentes del corpus | `GET /` |

Las rutas de detalle son:

- Auth: `POST /register` (crea la cuenta en `pending_email` y no abre sesión),
  `/resend-verification`, `/verify-email`, `/consent`, `/login`, `/refresh`, `/logout`,
  `/change-password`, `/delete-account`; `GET /me`.
- Legal: `GET /legal/documents`, `GET /legal/documents/:slug`, `GET /legal/status`
  (autenticado) y `POST /legal/accept` (re-consentimiento autenticado). Los documentos se
  publican por versión inmutable y el consentimiento se registra por separado para Términos y
  Privacidad. Ver [`../infra-docs/anexos/LEGAL.md`](../infra-docs/anexos/LEGAL.md).
- POI: `GET /`, `/near`, `/:slug`.
- Check-in: `POST /`.
- Perfil (autenticado): `GET/PATCH /me`, `GET/POST/DELETE /avatar`,
  `GET /check-ins`, `GET/PUT/DELETE /check-ins/:checkInId/photo`.
- Administración (admin): `GET /summary`, `/users`, `/locations`, `/audit`; `PATCH
  /users/:id/role`, `PATCH /users/:id/status` y `POST /users/:id/revoke-sessions` con
  reautenticación; CRUD y restauración de `/locations`; carga/borrado de imágenes y rotación
  de QR; administración heredada de `/adventures`; `/admin/legal/consent-records` (lista y
  exportación), `/admin/legal/consent-records/:id/certificate` y `/admin/legal/anchors`
  (crear y verificar).
- Conservación (autenticado, según capacidad): `POST /reports` solo con `report.create`;
  `GET /reports/mine`, `/reports/queue`, `/reports/:id` (el turista ya no tiene
  `report.read.own`); `PATCH /reports/:id/triage`; `POST /reports/:id/convert`;
  `GET /inspections`, `/inspectors`, `/inspections/:id`; `POST /inspections`,
  `/inspections/:id/start`, `/resume`, `/findings`, `/submit`, `/review`, `/close`,
  `/inspections/:id/interventions`; `PATCH /interventions/:id`.
- Aporte ciudadano (solo `report.evidence.contribute`): `GET /reports/evidence-queue` y
  `GET /reports/evidence-queue/:id` devuelven una proyección segura y paginada de reportes
  abiertos (`received`, `triaged`, `accepted`, `converted`) creados por `historian` o
  `inspector`. No exponen `reporterId`, GPS, triaje ni notas internas. Los reportes de
  `admin`, turistas, rechazados o cerrados responden `404`.
- Evidencia (autenticado y autorizado por recurso): `POST /evidence` con `evidence.upload` o
  `report.evidence.contribute`; `GET /evidence` y `GET /evidence/:id` solo con
  `evidence.read.assigned` o `evidence.read.audit`. El turista aporta al reporte pero no lista
  ni descarga evidencia. La evidencia se guarda en `uploads/documents/` y no se sirve por
  `/api/uploads`. El máximo es de 10 evidencias por reporte (`409 EVIDENCE_LIMIT_REACHED`).
- Administración de evidencia: `GET /admin/evidence/:id/access-log`.
- Asistente: `GET /assistant/status`; `POST /assistant/tourist/query` (público con rate
  limit) y `POST /assistant/inspection/query` (con `assistant.inspection`). La consulta
  acepta `contextLocationId` como pista de seguimiento que nunca filtra; la respuesta
  incluye `suggestions`, `options` y `poi`. Turismo mantiene hasta seis respuestas con
  sus citas durante 24 h desde la última interacción; `sourceTurnId` solicita las fuentes
  de una respuesta concreta y `showSources` indica si deben presentarse. Ver
  [`../infra-docs/RAG.md`](../infra-docs/RAG.md) y ADR-011.
- Fuentes: `GET /sources` exige `source.read` y devuelve solo metadatos paginados, nunca
  fragmentos ni `storageKey`.
- Canales: `GET /channels/telegram` consulta el vínculo, `POST /channels/telegram/link-code`
  genera un código de un solo uso y `DELETE /channels/telegram` revoca el vínculo. Todas
  exigen autenticación. El bot de Telegram consume el servidor MCP por stdio; no hay
  endpoints públicos nuevos para MCP. Ver [`../infra-docs/PRODUCTO.md`](../infra-docs/PRODUCTO.md)
  y el detalle en [`INTEGRACION-TELEGRAM.md`](../infra-docs/anexos/INTEGRACION-TELEGRAM.md).

El check-in y la foto pueden guardarse en fases separadas. Los tokens de QR no deben
guardarse ni registrarse en claro fuera del flujo de rotación.

Los tokens de verificación de correo y de consentimiento son de un solo uso, se guardan
hasheados y nunca deben aparecer en logs ni en la URL después de consumidos. El registro no
crea sesión: la sesión se emite únicamente en `POST /auth/consent` tras verificar el correo y
aceptar Términos y Privacidad por separado.

Las rutas de conservación están implementadas. El contrato OpenAPI conserva diferencias
conocidas con el código; se alinearán en una tarea de documentación pendiente. Hasta
entonces, la fuente de verdad de las rutas es `projects/backend/api/`.

Notificaciones y tiempo real (Socket.IO) siguen planificados; sus contratos en
[`../infra-docs/openapi.yaml`](../infra-docs/openapi.yaml) llevan `x-falconsync-status: planned` y no deben
tratarse como contratos vigentes. El asistente RAG y la visita 360° sí están implementados
y sus rutas llevan `x-falconsync-status: implemented`.

## Fuentes de verdad

- Rutas: `projects/backend/api/`
- Contratos del frontend: `projects/frontend/src/app/models/`
- Documentación funcional: [producto](../infra-docs/PRODUCTO.md); detalle en
  [POI](../infra-docs/anexos/POI.md), [autenticación](../infra-docs/anexos/AUTENTICACION.md) y
  [check-in](../infra-docs/anexos/AVENTURAS.md).
