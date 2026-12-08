# Casos de uso y secuencias — FALCONSYNC

> **Anexo técnico.** Documento de detalle subordinado a [`../REQUISITOS.md`](../REQUISITOS.md). Se conserva por precisión técnica; si hay contradicción, prevalece el canónico y se corrige este anexo.


| Campo | Valor |
|---|---|
| Versión | 1.1-draft |
| Fecha | 2026-11-28 |
| Estado | Casos con implementación verificada; UC-13 (tiempo real) sigue planificado. Requiere mantener el contrato alineado. |
| Autoridad | [`PLAN-IMPLEMENTACION.md`](../archivo/PLAN-IMPLEMENTACION.md), [`REQUISITOS.md`](../REQUISITOS.md), [`RBAC.md`](./RBAC.md), [`MODELO-DATOS.md`](./MODELO-DATOS.md) |
| Documentos relacionados | [`openapi.yaml`](../openapi.yaml), [`EVENTOS-TIEMPO-REAL.md`](../archivo/EVENTOS-TIEMPO-REAL.md), [`WIREFRAMES.md`](./WIREFRAMES.md), [`360.md`](./360.md) |

> Los casos describen el comportamiento objetivo. No sustituyen las pruebas ni declaran
> endpoints implementados. Las capacidades se aplican en el servidor; los guards de Angular
> solo mejoran la experiencia.

## 1. Actores y capacidades

| Actor | Rol de sistema | Capacidades principales |
|---|---|---|
| Visitante | Sin sesión | `assistant.tourist` con rate limit; lectura pública; 360 publicado. |
| Turista | `user` | `report.evidence.contribute`, `notification.read.own`, `realtime.connect`. No crea reportes, no consulta su historial y no lee evidencia de terceros. |
| Historiador | `historian` | `content.edit`, `content.review`, `source.read`, consulta del asistente técnico; no confirma severidad, no inspecciona ni cura 360°. |
| Inspector | `inspector` | `report.read.all`, `report.triage`, `inspection.create`, `inspection.execute`, `inspection.review`, `inspection.close`, `finding.propose`, `finding.confirm`, `intervention.propose`, `intervention.verify`, `asset.read`. No crea activos. |
| Administrador | `admin` | `account.manage`, `audit.read`, `source.manage`, `panorama.manage`, `panorama.publish`, `asset.read`; no inspecciona por defecto. |
| Operador | Fuera de la API | Despliegue, backups, monitoreo y scripts. |
| Autoridad patrimonial | Fuera del sistema | Autoriza piloto y valida contenido. |

Reglas de separación:

- El inspector asignado ejecuta; otro inspector revisa.
- El revisor confirma severidad; el inspector solo la propone.
- El verificador de una intervención es distinto del ejecutor.
- El admin no inspecciona, no confirma severidad y no cierra por su rol. La excepción es
  `break-glass.inspection`, con motivo, aprobación, vigencia y auditoría.
- El historiador no aprueba diagnósticos técnicos.

## 2. Catálogo de casos

| ID | Caso | Actor principal | HU / RF |
|---|---|---|---|
| UC-01 | Crear un reporte de conservación | Personal autorizado | HU-04, RF-16, RF-34 |
| UC-02 | Consultar los reportes propios del personal | Historiador / inspector / admin dueño | HU-05, RF-17 |
| UC-03 | Triar un reporte | Inspector | HU-08, RF-18 |
| UC-04 | Convertir un reporte en inspección | Inspector | HU-09, RF-19 |
| UC-05 | Planificar una inspección | Inspector | HU-10, RF-20 |
| UC-06 | Ejecutar una inspección y registrar hallazgos | Inspector | HU-10, HU-11, RF-21, RF-22 |
| UC-07 | Enviar una inspección a revisión | Inspector | HU-10, RF-21 |
| UC-08 | Revisar una inspección | Inspector revisor | HU-12, RF-23, RF-24 |
| UC-09 | Proponer y aprobar una intervención | Inspector | HU-14, RF-25 |
| UC-10 | Verificar una intervención | Inspector distinto | HU-14, RF-26 |
| UC-11 | Cerrar una inspección | Inspector revisor | HU-13, RF-27 |
| UC-12 | Consultar evidencia con auditoría | Inspector autorizado | HU-04, HU-11, RF-41, RF-42 |
| UC-13 | Recibir notificaciones en tiempo real | Usuario autenticado | HU-17, HU-18, RF-44 a RF-52 |
| UC-14 | Consultar la guía turística | Visitante | HU-22, RF-59, RF-60 |
| UC-15 | Consultar el asistente técnico | Inspector / historiador | HU-21, RF-59, RF-62 |
| UC-16 | Ver una visita 360° | Visitante | HU-02, RF-67 a RF-70 |
| UC-17 | Registrar y versionar fuentes RAG | Admin (historiador en consulta) | HU-23, RF-53 a RF-55 |
| UC-18 | Reconstruir la proyección de conservación | Operador | RN-11, RF-28 |
| UC-19 | Consultar el catálogo patrimonial oficial | Público / personal con `asset.read` | HU-10, RF-11, RF-12 |
| UC-20 | Aportar evidencia a un reporte del personal | Turista | HU-30, RF-99 |
| UC-21 | Proponer y revisar contenido editorial | Historiador | HU-06, RF-15, RF-100 a RF-104 |
| UC-22 | Reportar y resolver una incidencia histórico-documental | Historiador | HU-31, RF-105 a RF-109 |
| UC-23 | Corregir la ficha técnica de un activo patrimonial | Admin | HU-32, RF-110 a RF-114 |

## 3. Casos detallados

### UC-01 — Crear un reporte de conservación

| Campo | Valor |
|---|---|
| Actor | `historian`, `inspector` o `admin` con sesión activa |
| Capacidad | `report.create` |
| Precondiciones | Cuenta activa; `tokenVersion` vigente; `mustChangePassword=false`; al menos un destino (`heritageAssetId` o `locationId`). |
| Disparador | El usuario pulsa “Reportar daño” y envía el formulario. |
| Resultado | Reporte en `received`, con evidencia opcional y evento `report.created`. |

Flujo principal:

1. La SPA valida categoría, descripción, fecha de captura y destino.
2. Si la cuenta tiene `evidence.upload` (inspector), puede adjuntar hasta 10 fotos; se suben
   primero o después de crear el reporte, con `ownerType=Report`.
3. `POST /api/reports` con `Idempotency-Key`.
4. El servidor verifica capacidad, cuenta, destino y versiones.
5. Crea `Report` en `received`, `version=0`.
6. Registra `DomainEvent` `report.created` con actor y correlación.
7. Persiste una notificación para el reportante y, si corresponde, alerta a inspectores.
8. Devuelve `201` con el reporte y `ETag`.

Alternativas:

- Sin `report.create` (rol `user`): `403 FORBIDDEN`.
- Sin destino: `400 VALIDATION_ERROR`.
- Destino inexistente o no accesible: `404 NOT_FOUND`.
- Evidencia con MIME falso: `415 UNSUPPORTED_MEDIA_TYPE`.
- Evidencia en cuarentena: `409 EVIDENCE_QUARANTINED`.
- Reintento con la misma clave y cuerpo: misma respuesta; cuerpo distinto: `409
  IDEMPOTENCY_CONFLICT`.

Postcondiciones: el reporte existe, el estado público no cambia y la evidencia queda privada.

### UC-02 — Consultar los reportes propios del personal

| Campo | Valor |
|---|---|
| Actor | Historiador, inspector o admin dueño del reporte |
| Capacidad | `report.read.own` |
| Precondiciones | Sesión activa con rol de personal autorizado. |
| Resultado | Lista paginada de reportes propios con estado e historial resumido. |

> El turista quedó fuera de este caso: no accede a `/reportes`, no consulta su historial y
> recibe `403` en `/api/reports/mine`. Su flujo equivalente es UC-20.

Flujo principal:

1. `GET /api/reports/mine?page=1&limit=20&state=...`.
2. El servidor filtra por `reporterId` del actor; nunca por un ID de la URL.
3. Devuelve `items`, `page`, `limit`, `total` y `hasMore`.
4. El detalle `GET /api/reports/:id` incluye historial de eventos y evidencia autorizada.

Alternativas:

- Un usuario intenta leer un reporte ajeno: `404 NOT_FOUND` (no revela existencia).
- Un inspector autorizado usa `GET /api/reports/:id` con `report.read.all`.
- Un turista intenta `GET /api/reports/mine` o `/api/reports/:id`: `403 FORBIDDEN`.

### UC-03 — Triar un reporte

| Campo | Valor |
|---|---|
| Actor | Inspector |
| Capacidad | `report.triage` |
| Precondiciones | Reporte en `received`; actor ≠ reportante; `If-Match` con la versión actual. |
| Resultado | Reporte en `triaged` y luego `accepted`, `rejected` o `closed`. |

Flujo principal:

1. El inspector abre la bandeja y revisa el reporte y su evidencia.
2. `PATCH /api/reports/:id/triage` con `{ decision, reason, notes? }`.
3. El servidor valida la transición y la capacidad.
4. Registra `triage` (decisión, actor, fecha, nota).
5. Transita a `accepted`, `rejected` o `closed`; `rejected` y `closed` exigen
   `rejectionReason`.
6. Registra evento y notifica al reportante.
7. Devuelve `200` con el reporte actualizado y nuevo `ETag`.

Alternativas:

- `decision=accept` sin inspección: el reporte queda `accepted` y espera conversión.
- `decision=reject` sin motivo: `400 VALIDATION_ERROR`.
- Versión desactualizada: `409 VERSION_CONFLICT`.
- El reportante intenta triar: `403 FORBIDDEN`.

### UC-04 — Convertir un reporte en inspección

| Campo | Valor |
|---|---|
| Actor | Inspector |
| Capacidad | `report.triage` |
| Precondiciones | Reporte en `accepted`; activo enlazado `active`; `Idempotency-Key`; `If-Match`. |
| Resultado | Inspección `planned` enlazada al reporte; reporte en `converted`. |

Flujo principal:

1. `POST /api/reports/:id/convert` con tipo, alcance, fecha y posible inspector asignado.
2. El servidor valida que el reporte esté `accepted` y que el activo exista.
3. Crea `Inspection` en `planned` con `reportId` único.
4. Actualiza `Report.inspectionId` y `state=converted`.
5. Registra `DomainEvent` `report.converted` e `inspection.created`.
6. Notifica al inspector asignado y al reportante.
7. Devuelve `201` con reporte e inspección.

Alternativas:

- Reporte ya convertido: `409 REPORT_ALREADY_CONVERTED` (o misma respuesta si la clave de
  idempotencia coincide).
- Reporte no aceptado: `409 REPORT_NOT_ACCEPTED`.
- Activo archivado: `409 INVALID_TRANSITION`.
- Falla la creación de la inspección: no se actualiza el reporte (D-09) o se compensa con
  evento y reintento (sin D-09).

### UC-05 — Planificar una inspección

| Campo | Valor |
|---|---|
| Actor | Inspector |
| Capacidad | `inspection.create` |
| Precondiciones | Activo `active`; inspector asignado con rol `inspector`; alcance definido. |
| Resultado | Inspección `planned` con fecha y responsable. |

Flujo principal:

1. `POST /api/inspections` con `assetId`, `type`, `scope`, `scheduledAt?`, `inspectorId?`.
2. El servidor valida el activo y el inspector.
3. Crea la inspección en `planned`.
4. Registra `inspection.created` y notifica al inspector.
5. Devuelve `201`.

Alternativas:

- Activo inexistente/archivado: `404` o `409`.
- Inspector sin rol: `400 VALIDATION_ERROR`.
- El admin intenta crear una inspección por su rol: `403 FORBIDDEN`; solo `break-glass`.

### UC-06 — Ejecutar una inspección y registrar hallazgos

| Campo | Valor |
|---|---|
| Actor | Inspector asignado |
| Capacidad | `inspection.execute`, `finding.propose`, `evidence.upload` |
| Precondiciones | Inspección `planned` o `returned`; actor asignado; `If-Match`. |
| Resultado | Inspección `in_progress` con hallazgos propuestos y evidencia privada. |

Flujo principal:

1. `POST /api/inspections/:id/start` con `If-Match`.
2. La inspección pasa a `in_progress` y registra `inspection.started`.
3. Para cada hallazgo, `POST /api/inspections/:id/findings` con categoría, descripción,
   severidad propuesta, `requiresIntervention` y evidencia opcional.
4. Cada hallazgo recibe `findingId` UUID y estado `proposed`.
5. La evidencia se sube con `ownerType=Inspection` y `findingId` si aplica.
6. El servidor valida que el actor sea el inspector asignado.
7. Cada operación incrementa `version` y registra evento.

Alternativas:

- Inspector B intenta ejecutar la inspección de A: `403 FORBIDDEN`.
- Hallazgo sin descripción: `400 VALIDATION_ERROR`.
- Más de 50 hallazgos: `409 INSPECTION_FINDING_LIMIT`.
- Evidencia no disponible: `409 EVIDENCE_QUARANTINED`.

### UC-07 — Enviar una inspección a revisión

| Campo | Valor |
|---|---|
| Actor | Inspector asignado |
| Capacidad | `inspection.execute` |
| Precondiciones | Inspección `in_progress` o `returned`; al menos un hallazgo o
`noFindingsDeclared=true`; `If-Match`. |
| Resultado | Inspección `submitted`; notificación al revisor. |

Flujo principal:

1. `POST /api/inspections/:id/submit` con `{ noFindingsDeclared, notes? }`.
2. El servidor verifica que haya hallazgos o una declaración explícita de “sin hallazgos”.
3. Transita a `submitted`, registra `submittedAt` y evento.
4. Persiste notificación para revisores disponibles.
5. Devuelve `200` con el nuevo estado y `ETag`.

Alternativas:

- Sin hallazgos y sin declaración: `409 INSPECTION_EMPTY`.
- Inspección no asignada al actor: `403 FORBIDDEN`.
- Versión desactualizada: `409 VERSION_CONFLICT`.

### UC-08 — Revisar una inspección

| Campo | Valor |
|---|---|
| Actor | Inspector revisor, distinto del inspector |
| Capacidad | `inspection.review`, `finding.confirm` |
| Precondiciones | Inspección `submitted`; revisor ≠ inspector; `If-Match`. |
| Resultado | Inspección `reviewed` o `returned`, con severidades confirmadas y resultado. |

Flujo principal:

1. El revisor abre la inspección y revisa hallazgos y evidencia.
2. `POST /api/inspections/:id/review` con `{ decision, reviewNotes, result?, findings? }`.
3. Si `decision=approved`:
   - exige `result` (`good`, `fair`, `poor`);
   - exige que cada hallazgo propuesto quede `confirmed` o `discarded`;
   - exige `severityConfirmed` en los confirmados;
   - transita a `reviewed`.
4. Si `decision=returned`:
   - exige `reviewNotes`;
   - transita a `returned`;
   - notifica al inspector.
5. Registra evento y notificación.
6. Devuelve `200`.

Alternativas:

- El inspector intenta revisar su propia inspección: `409 SELF_REVIEW_FORBIDDEN`.
- Faltan severidades confirmadas: `400 VALIDATION_ERROR`.
- Resultado ausente: `400 VALIDATION_ERROR`.
- Versión desactualizada: `409 VERSION_CONFLICT`.
- `break-glass`: admin con motivo, aprobación y vigencia; se registra evento especial.

### UC-09 — Proponer y aprobar una intervención

| Campo | Valor |
|---|---|
| Actor | Inspector proponente; revisor aprueba |
| Capacidad | `intervention.propose`; aprobación con `inspection.review` |
| Precondiciones | Inspección `in_progress` o `reviewed`; hallazgos confirmados que la requieran; actor ≠ proponente para aprobar. |
| Resultado | Intervención `approved`. |

Flujo principal:

1. `POST /api/interventions` con `inspectionId`, `findingIds`, tipo, descripción y ejecutor.
2. El servidor valida que los hallazgos pertenezcan a la inspección y que estén confirmados.
3. Crea la intervención en `proposed`.
4. Registra `intervention.proposed` y notifica al revisor.
5. El revisor `POST /api/interventions/:id/approve` (o la transición equivalente definida en
   el contrato) con `If-Match`.
6. La intervención pasa a `approved`; se registra `approvedBy` y evento.

Alternativas:

- Hallazgo de otra inspección: `400 VALIDATION_ERROR`.
- Proponente intenta aprobar: `409 SELF_APPROVAL_FORBIDDEN`.
- Intervención rechazada: `rejected` con motivo; no cuenta para el cierre.

> **Decisión pendiente:** el plan no define una capacidad `intervention.approve`. Se propone
> usar `inspection.review` con actor distinto del proponente (FD-05). Si se rechaza, se añade
> una capacidad explícita y se actualiza [`RBAC.md`](./RBAC.md).

### UC-10 — Verificar una intervención

| Campo | Valor |
|---|---|
| Actor | Inspector distinto del ejecutor |
| Capacidad | `intervention.verify` |
| Precondiciones | Intervención `completed`; verificador ≠ ejecutor usuario; evidencia `available`; `If-Match`. |
| Resultado | Intervención `verified`, apta para el cierre. |

Flujo principal:

1. `POST /api/interventions/:id/verify` con notas y evidencia adicional si corresponde.
2. El servidor valida separación de funciones y evidencia disponible.
3. Transita a `verified`, registra `verifiedBy`, `verifiedAt` y evento.
4. Notifica al inspector y al revisor.
5. Devuelve `200`.

Alternativas:

- El ejecutor intenta verificar: `409 SELF_VERIFY_FORBIDDEN`.
- Sin evidencia: `409 EVIDENCE_REQUIRED`.
- Evidencia en cuarentena: `409 EVIDENCE_QUARANTINED`.
- Intervención no completada: `409 INVALID_TRANSITION`.

### UC-11 — Cerrar una inspección

| Campo | Valor |
|---|---|
| Actor | Inspector revisor |
| Capacidad | `inspection.close` |
| Precondiciones | Inspección `reviewed`; `If-Match`; regla de cierre satisfecha. |
| Resultado | Inspección `closed`; proyección pública actualizada; evento y notificaciones. |

Flujo principal:

1. `POST /api/inspections/:id/close` con `{ justification?, expectedVersion? }`.
2. El servidor verifica que todo hallazgo `requiresIntervention=true` tenga una intervención
   `verified`.
3. Para hallazgos sin intervención que la requieran, exige justificación y revisión.
4. En transacción (D-09):
   - actualiza la inspección a `closed`;
   - actualiza `Location.conservationStatus`, `conservationVerifiedAt` y `lastInspectionId`;
   - registra `inspection.closed` y `conservation.projected`;
   - persiste notificaciones.
5. Devuelve `200` con el estado final y la proyección.

Alternativas:

- Falta intervención verificada: `409 CLOSURE_REQUIRES_VERIFIED_INTERVENTION`.
- Justificación ausente: `400 VALIDATION_ERROR`.
- Versión desactualizada: `409 VERSION_CONFLICT`.
- Falla la proyección con D-09: no se cierra; sin D-09, se marca pendiente y se reintenta.

### UC-12 — Consultar evidencia con auditoría

| Campo | Valor |
|---|---|
| Actor | Dueño del reporte, inspector asignado o revisor |
| Capacidad | `evidence.read.assigned` |
| Precondiciones | Evidencia `available`; actor autorizado por `ownerType` + `ownerId`. |
| Resultado | Binario privado servido una vez y acceso registrado. |

Flujo principal:

1. `GET /api/evidence/:id` con `purpose` declarado.
2. El servidor autoriza por recurso, no solo por rol.
3. Verifica `scanStatus=available` y `sha256` del archivo.
4. Registra `EvidenceAccessLog` con actor, IP, agente, motivo y fecha.
5. Transmite con `Cache-Control: private, no-store` y `Content-Disposition`.
6. Devuelve `200`.

Alternativas:

- Evidencia de otro usuario: `404 NOT_FOUND`.
- Evidencia en cuarentena: `409 EVIDENCE_QUARANTINED`.
- Hash alterado: `409 EVIDENCE_INTEGRITY_FAILED` y alerta.
- Admin intenta descargar binario por su rol: `403 FORBIDDEN`; solo metadatos/auditoría.

### UC-13 — Recibir notificaciones en tiempo real

| Campo | Valor |
|---|---|
| Actor | Usuario autenticado |
| Capacidad | `realtime.connect`, `notification.read.own` |
| Precondiciones | Sesión activa; ticket de 60 s; `tokenVersion` vigente. |
| Resultado | Notificaciones entregadas y recuperables por cursor. |

Flujo principal:

1. `POST /api/realtime/ticket` devuelve un ticket de un solo uso.
2. El cliente conecta a Socket.IO con `auth: { ticket }`; nunca en query string.
3. El servidor valida ticket, `tokenVersion` y rol; decide salas:
   `user:<id>`, `role:inspector` o `inspection:<id>`.
4. Al crearse una notificación, se persiste y luego se emite `notification.created`.
5. El cliente confirma con `ack`; deduplica por `eventId`.
6. Si se desconecta, reconecta con `lastCursor`; el servidor reenvía las notificaciones
   perdidas.
7. `POST /api/notifications/:id/read` marca lectura.

Alternativas:

- Ticket expirado/reutilizado: `401 REALTIME_TICKET_EXPIRED` o `REALTIME_TICKET_USED`.
- Sala no autorizada: `403 REALTIME_FORBIDDEN`.
- Duplicado: se ignora por `eventId`.
- Clúster sin Redis: el despliegue queda limitado a una instancia.

### UC-14 — Consultar la guía turística

| Campo | Valor |
|---|---|
| Actor | Visitante o usuario autenticado |
| Capacidad | `assistant.tourist` con rate limit |
| Precondiciones | Pregunta dentro del alcance turístico. |
| Resultado | Respuesta con citas y etiqueta de confianza, o abstención. |

Flujo principal:

1. `POST /api/assistant/tourist/query` con pregunta y POI opcional.
2. El servidor normaliza la pregunta, detecta el POI y la intención, y recupera fragmentos con `$text` y filtros.
3. Aplica la política de fuentes: A–D como fuente final según `usagePolicy`; E solo contexto etiquetado.
4. Compone la respuesta solo con citas literales de máximo 25 palabras o hechos estructurados verificados. No hay generación libre.
5. Valida cada cita contra un `chunkId` recuperado, su literalidad, página o sección y nivel; si una falla, se abstiene por completo.
6. Si no hay evidencia suficiente, responde `abstained=true` con `abstentionReason` y explica qué falta.
7. Devuelve fuentes, fecha, `corpusVersion` y etiqueta (`Oficial UNESCO`, `Oficial estatal`, `Oficial local`, `Histórico 2008`, `Académico`, `Referencia`, `Externo`, `No verificado`, `Documentación del proyecto`, `Tradición local`).

Alternativas:

- Pregunta técnica: se redirige al asistente técnico o se abstiene.
- Fuente E: se etiqueta como no verificada; nunca se presenta como estado de conservación.
- Rate limit: `429 RATE_LIMITED`.
- Cita inválida: se descarta la respuesta y se abstiene.

### UC-15 — Consultar el asistente técnico

| Campo | Valor |
|---|---|
| Actor | Inspector; historiador en consulta |
| Capacidad | `assistant.inspection` |
| Precondiciones | Sesión activa; pregunta sobre normativa, patología o evidencia. |
| Resultado | Respuesta técnica con citas A/B/C o abstención. |

Flujo principal:

1. `POST /api/assistant/inspection/query` con pregunta, activo o inspección.
2. El servidor recupera solo fuentes A, B y C técnico.
3. No usa Wikipedia, redes sociales ni reseñas para diagnosticar; tampoco datos de inspección, evidencia o reportes en v1.
4. Compone con citas literales o hechos estructurados y valida cada cita contra el fragmento recuperado.
5. Si no hay evidencia, responde “no consta” con `abstained=true`.
6. No ejecuta escrituras, no asigna severidad, no cierra inspecciones.

Alternativas:

- Usuario sin capacidad: `403 FORBIDDEN`.
- Fuente insuficiente: `abstained=true`.
- Intento de inyección: se ignora la orden embebida y se responde con el contexto permitido.

### UC-16 — Ver una visita 360°

| Campo | Valor |
|---|---|
| Actor | Visitante |
| Capacidad | Lectura pública |
| Precondiciones | Panorama `published`, `visibility=public`, derechos documentados y destino publicado. |
| Resultado | Fallback accesible primero; escena 360° bajo activación explícita, con hotspots y créditos. |

Flujo principal:

1. `GET /api/panoramas` o `GET /api/panoramas/:id`.
2. El servidor filtra `published` y `visibility=public`.
3. Devuelve escena, hotspots, créditos, licencia y fallback.
4. La SPA muestra el fallback con alt, descripción y créditos; no inicializa WebGL.
5. La persona pulsa «Activar vista 360°»; se descarga el derivado verificado y se crea el
   renderer WebGL propio.
6. Flechas, `+`/`-`, «Centrar» y «Ver imagen fija» controlan la vista. Los hotspots del lienzo
   son ayudas visuales; la navegación accesible usa una lista de enlaces reales.
7. El usuario puede volver al fallback o abrir la transcripción si existe.

Alternativas:

- Panorama `inspection`: `404 NOT_FOUND` en la API pública y en la curaduría.
- Derechos incompletos: no se publica (`409 RIGHTS_INCOMPLETE`).
- Imagen no disponible o checksum alterado: `503 PANORAMA_INTEGRITY_ERROR`; se conserva el fallback.
- Sin WebGL o fallo del renderer: se informa y se mantiene el fallback.
- No hay autogiro, autoplay, pantalla completa ni botón de movimiento.

### UC-17 — Registrar y versionar fuentes RAG

| Campo | Valor |
|---|---|
| Actor | Admin con `source.manage`; historiador con `source.read` |
| Capacidad | `source.manage` / `source.read` |
| Precondiciones | Derechos verificados; checksum; nivel de acceso. |
| Resultado | `SourceDocument` y `SourceChunk` versionados. |

Flujo principal:

1. El operador registra título, institución, versión, fecha, páginas, licencia, derechos,
   acceso, checksum y almacenamiento.
2. El sistema valida checksum y derechos.
3. Se extrae texto conservando página y sección.
4. Se fragmenta con tamaño y solape definidos; cada fragmento conserva `documentId` y
   `ordinal`.
5. Se indexa léxicamente; `embedding` queda nulo hasta D-12.
6. Una versión nueva marca la anterior como `superseded`; no la borra.
7. `GET /api/admin/sources` lista el registro.

Alternativas:

- Sin derechos: no se activa.
- Checksum duplicado: `409 DUPLICATE_KEY`.
- Fuente retirada: `retracted`; no se usa en respuestas nuevas.

> **Inconsistencia detectada:** HU-23 atribuye al historiador “registrar y versionar fuentes
> RAG”, pero [`RBAC.md`](./RBAC.md) asigna `source.manage` solo a `admin` y `source.read` al
> historiador. Este caso se documenta con la matriz vigente; la inconsistencia debe resolverse
> antes de implementar (OI-01).

### UC-18 — Reconstruir la proyección de conservación

| Campo | Valor |
|---|---|
| Actor | Operador |
| Capacidad | Script con acceso a base de datos; no endpoint de producto |
| Precondiciones | Backup reciente; ventana de mantenimiento; autorización. |
| Resultado | `Location.conservationStatus` recalculado y reporte de diferencias. |

Flujo principal:

1. `node scripts/rebuildConservationProjection.js --dry-run`.
2. El script lista POI enlazados, inspecciones cerradas y diferencias.
3. Se revisa el reporte y se aprueba.
4. `--apply` actualiza solo los POI con diferencias y registra `conservation.projected`.
5. Se verifica el conteo y se conserva el reporte.

Alternativas:

- Sin inspección revisada: `unknown`.
- Error de datos: se detiene y no aplica cambios.
- Sin backup: no se ejecuta `--apply`.

### UC-19 — Consultar el catálogo patrimonial oficial

| Campo | Valor |
|---|---|
| Actor | Público para `asset.read`; operador para la importación oficial |
| Capacidad | `asset.read` para consultar; importación por `seedHeritageAssets.js` o CLI |
| Precondiciones | Catálogo cargado desde una fuente oficial; activos con geometría si están activos. |
| Resultado | Consulta de activos activos; no existe alta libre desde la web. |

Flujo principal:

1. El operador actualiza `seedHeritageAssets.js` con la fuente oficial y ejecuta
   `npm run seed:assets`.
2. El seed valida código, tipo, geometría, `sourceRefs` y enlace al POI.
3. `GET /api/heritage-assets` lista los activos activos para el personal y el público.
4. El inspector selecciona un activo existente al crear una inspección o un reporte.
5. Si falta un activo, el inspector registra un hallazgo o solicitud de inventario; no lo crea.

Alternativas:

- Activo inexistente: se abre una solicitud de inventario; no se inventa desde la UI.
- `unescoStatus=inscribed` sin `sourceRefs`: el seed lo rechaza.
- Activo archivado: no admite nuevas inspecciones.
- Un POI sin activo sigue siendo un POI turístico; no se crea patrimonio por conveniencia.
- El admin gestiona inventario, pero no inspecciona por su rol.

Postcondiciones: el activo existe con código estable; el POI no cambia de estado público y
no se infiere `unescoStatus` del nombre, del circuito ni de la ubicación.

### UC-20 — Aportar evidencia a un reporte del personal

| Campo | Valor |
|---|---|
| Actor | Turista (`user`) |
| Capacidad | `report.evidence.contribute` |
| Precondiciones | Sesión activa; el reporte pertenece a un `historian` o `inspector` activo; estado `received`, `triaged`, `accepted` o `converted`; menos de 10 evidencias. |
| Resultado | Evidencia privada asociada al reporte, disponible para el personal autorizado. |

Flujo principal:

1. El turista abre **Aportar evidencia** (`/evidencias`), un enlace directo separado de
   “Áreas” y de “Mis reportes”.
2. `GET /api/reports/evidence-queue` devuelve solo reportes abiertos de historiadores e
   inspectores, con una proyección segura: activo o POI, categoría, descripción, fecha,
   estado y cantidad de evidencia.
3. El turista abre el detalle `GET /api/reports/evidence-queue/:id`.
4. Completa el motivo y adjunta JPEG, PNG, WebP o PDF de hasta 10 MB.
5. `POST /api/evidence` con `ownerType=Report` valida la capacidad, el rol del reportante y
   el estado; procesa la imagen, elimina EXIF y calcula SHA-256.
6. La evidencia queda `available` tras el análisis de seguridad y se asocia al reporte.
7. La UI confirma: “Evidencia adjuntada. El equipo de conservación podrá consultarla.”

Alternativas:

- Reporte creado por `admin`, por un turista, rechazado o cerrado: `404 NOT_FOUND`.
- Inspección o intervención como propietario: `404 NOT_FOUND`.
- Reporte con 10 evidencias: `409 EVIDENCE_LIMIT_REACHED`.
- El turista intenta listar o descargar evidencia: `403 FORBIDDEN`.
- El reporte deja de estar abierto entre el listado y la carga: `404 NOT_FOUND`.

Postcondiciones: la evidencia queda privada, asociada al reporte y visible solo para el
reportante original, los inspectores autorizados y la auditoría de metadatos. El turista no
conserva historial de reportes ni acceso a la evidencia existente.

### UC-21 — Proponer y revisar contenido editorial

| Campo | Valor |
|---|---|
| Actor | Historiador autor y otro historiador revisor |
| Capacidad | `content.edit` para crear, editar y enviar; `content.review` para aprobar o rechazar |
| Precondiciones | Sesión activa; POI publicado; cuenta con rol `historian`; propuesta en el estado correcto. |
| Resultado | Propuesta aplicada a la ficha con auditoría, o rechazada con comentario. |

Flujo principal:

1. El autor abre `/contenido/nuevo`, selecciona una ficha publicada y edita solo campos
   editoriales: periodo, historia, qué es, datos de interés, información para visitantes,
   fuentes y citas.
2. `POST /api/content` guarda un borrador con `baseSnapshot` y `proposed`.
3. El autor revisa el diff y pulsa “Guardar y enviar a revisión”; el servicio exige cambios
   reales, resumen ≥ 10 y `If-Match`.
4. La propuesta pasa a `submitted`; se notifica a los demás historiadores.
5. Otro historiador abre la propuesta en “Por revisar”, compara la ficha actual con la
   propuesta y escribe un comentario.
6. `POST /api/content/:id/review` con `approve` aplica los campos editoriales a `Location`,
   actualiza `contentReviewedAt`, deja auditoría y notifica al autor.
7. El autor consulta el resultado y la ficha pública muestra el contenido aprobado.

Alternativas:

- El revisor rechaza con un comentario ≥ 10: la propuesta queda `rejected`, la ficha no
  cambia y el autor puede editarla para reabrirla.
- El autor intenta revisar su propia propuesta: `403 SELF_REVIEW_FORBIDDEN`.
- La ficha cambió desde el snapshot: `409 CONTENT_STALE` con los campos afectados.
- La propuesta no introduce cambios: `409 NO_CONTENT_CHANGES`.
- Versión desactualizada: `409 VERSION_CONFLICT`; falta `If-Match`: `428 VERSION_REQUIRED`.
- Admin o inspector intentan acceder: `403 FORBIDDEN`.

Postcondiciones: la ficha conserva sus datos técnicos; solo cambian los campos editoriales
aprobados. La propuesta conserva el snapshot y el historial de revisión; `AuditLog` registra
la transición y el autor recibe una notificación.

### UC-22 — Reportar y resolver una incidencia histórico-documental

| Campo | Valor |
|---|---|
| Actor | Historiador autor y otro historiador revisor |
| Capacidad | `historical.report.create` para crear y editar; `historical.report.review` para aceptar o rechazar |
| Precondiciones | Sesión activa; POI publicado; rol `historian`; reporte en el estado correcto. |
| Resultado | Reporte aceptado y corregido con una propuesta editorial, o rechazado con motivo. |

Flujo principal:

1. El autor abre `/contenido/reportes`, pulsa “Nuevo reporte” y selecciona un POI publicado,
   una categoría, una prioridad, un título, una descripción y hasta cinco fuentes URL.
2. `POST /api/historical-reports` crea el reporte en `open`.
3. Otro historiador abre la pestaña “Por revisar”, lee la incidencia y acepta o rechaza.
4. Si acepta, `POST /api/historical-reports/:id/review` lo pasa a `accepted`; el autor recibe
   el aviso.
5. El autor abre el reporte y pulsa “Crear propuesta editorial”; `/contenido/nuevo?reporte=:id`
   preselecciona la ficha. `POST /api/content` guarda `historicalReportId`.
6. Otro historiador aprueba la propuesta; la transacción aplica los campos editoriales,
   resuelve el reporte (`resolved`) y deja auditoría obligatoria.

Alternativas:

- El revisor rechaza con un motivo ≥ 10: el reporte queda `rejected`; el autor puede editarlo
  y vuelve a `open`.
- El autor intenta revisar su reporte: `403 SELF_REVIEW_FORBIDDEN`.
- La propuesta se vincula a un reporte rechazado o a otro POI:
  `409 HISTORICAL_REPORT_NOT_LINKABLE` o `409 HISTORICAL_REPORT_LOCATION_MISMATCH`.
- La propuesta se rechaza: el reporte sigue `accepted` y se puede crear otra propuesta.
- Admin o inspector intentan acceder: `403 FORBIDDEN`.

Postcondiciones: el reporte conserva su historial, no crea `Report`, `Inspection` ni
`Evidence`, no captura GPS y la ficha pública refleja la corrección aprobada.

### UC-23 — Corregir la ficha técnica de un activo patrimonial

| Campo | Valor |
|---|---|
| Actor | Admin |
| Capacidad | `asset.edit` |
| Precondiciones | Sesión activa; activo vigente; motivo verificable. |
| Resultado | Activo actualizado con versión, snapshot y auditoría. |

Flujo principal:

1. El admin abre `/admin/activos`, selecciona el activo y pulsa “Editar”.
2. Corrige nombre, tipo, estado UNESCO, protección, dirección, descripción, fuentes o la
   geometría `Point`.
3. Escribe un motivo de al menos 10 caracteres y guarda con `If-Match`.
4. `PATCH /api/heritage-assets/:id` valida, actualiza el activo, crea `HeritageAssetVersion` y
   registra `asset.updated` en la misma transacción.
5. El historial muestra la versión, el motivo, el actor, los campos y el snapshot técnico.

Alternativas:

- Sin cambios reales: `409 NO_ASSET_CHANGES`.
- Versión desactualizada: `409 VERSION_CONFLICT`; falta `If-Match`: `428 VERSION_REQUIRED`.
- Inspector o historiador intentan editar: `403 FORBIDDEN`.
- UNESCO inscrito o zona de amortiguamiento sin fuente: `422 UNESCO_SOURCE_REQUIRED`.
- Motivo corto o geometría inválida: `422 VALIDATION_ERROR`.

Postcondiciones: `code`, `locationId`, `status`, `notes` y `createdBy` no cambian; el catálogo
público conserva el activo; no se crea ni se archiva desde la web.

## 4. Secuencias

### S-01 — Reporte con evidencia

```mermaid
sequenceDiagram
    autonumber
    actor U as Personal autorizado
    participant SPA as Angular SPA
    participant API as API Express
    participant DB as MongoDB
    participant ST as Almacenamiento privado
    participant EV as DomainEvent

    U->>SPA: Completa reporte y adjunta foto
    SPA->>API: POST /api/reports (Idempotency-Key)
    API->>API: authorize(report.create)
    API->>DB: insert Report (received)
    API->>EV: insert report.created
    API-->>SPA: 201 Report + ETag
    SPA->>API: POST /api/evidence (multipart, ownerType=Report)
    API->>API: validate MIME, EXIF, hash
    API->>ST: write private file
    API->>DB: insert Evidence (pending_scan)
    API-->>SPA: 202 Evidence pending_scan
    API->>DB: scan result -> available
    API->>EV: insert evidence.available
```

### S-01b — Aporte ciudadano de evidencia

```mermaid
sequenceDiagram
    autonumber
    actor T as Turista
    participant SPA as Angular SPA
    participant API as API Express
    participant DB as MongoDB
    participant ST as Almacenamiento privado
    participant EV as DomainEvent

    T->>SPA: Abre /evidencias
    SPA->>API: GET /api/reports/evidence-queue
    API->>API: authorize(report.evidence.contribute)
    API->>DB: reports de historian/inspector abiertos
    API-->>SPA: 200 proyección segura + paginación
    T->>SPA: Elige reporte, motivo y archivo
    SPA->>API: POST /api/evidence (ownerType=Report)
    API->>API: valida rol del reportante, estado y cupo
    API->>ST: escribe archivo privado
    API->>DB: insert Evidence available
    API->>DB: push evidenceIds en Report
    API->>EV: insert evidence.uploaded
    API-->>SPA: 202 Evidence
    SPA-->>T: Confirmación de aporte
```

### S-02 — Triaje y conversión

```mermaid
sequenceDiagram
    autonumber
    actor I as Inspector
    participant API as API Express
    participant DB as MongoDB
    participant EV as DomainEvent
    participant N as Notification

    I->>API: PATCH /api/reports/:id/triage (If-Match)
    API->>API: authorize(report.triage)
    API->>DB: update Report triage + accepted/rejected/closed
    API->>EV: insert report.triaged
    API->>N: persist notification(reporter)
    API-->>I: 200 Report + ETag
    I->>API: POST /api/reports/:id/convert (Idempotency-Key)
    API->>API: require state=accepted
    API->>DB: insert Inspection (planned)
    API->>DB: update Report converted + inspectionId
    API->>EV: insert report.converted + inspection.created
    API->>N: persist notification(inspector, reporter)
    API-->>I: 201 Report + Inspection
```

### S-03 — Ejecución y envío a revisión

```mermaid
sequenceDiagram
    autonumber
    actor I as Inspector asignado
    participant API as API Express
    participant DB as MongoDB
    participant EV as DomainEvent

    I->>API: POST /api/inspections/:id/start (If-Match)
    API->>DB: update state=in_progress
    API->>EV: insert inspection.started
    API-->>I: 200 Inspection
    loop Por cada hallazgo
        I->>API: POST /api/inspections/:id/findings
        API->>DB: push Finding proposed
        API->>EV: insert finding.proposed
    end
    I->>API: POST /api/inspections/:id/submit
    API->>API: require findings>0 or noFindingsDeclared
    API->>DB: update state=submitted
    API->>EV: insert inspection.submitted
    API-->>I: 200 Inspection
```

### S-04 — Revisión aprobada o devuelta

```mermaid
sequenceDiagram
    autonumber
    actor R as Inspector revisor
    participant API as API Express
    participant DB as MongoDB
    participant EV as DomainEvent
    participant N as Notification

    R->>API: POST /api/inspections/:id/review (If-Match)
    API->>API: require reviewer != inspector
    alt decision=returned
        API->>DB: update state=returned
        API->>EV: insert inspection.returned
        API->>N: notify inspector
        API-->>R: 200 Inspection
    else decision=approved
        API->>API: require result + confirmed severities
        API->>DB: update state=reviewed, result, findings
        API->>EV: insert inspection.reviewed
        API->>N: notify inspector
        API-->>R: 200 Inspection
    end
```

### S-05 — Intervención verificada y cierre

```mermaid
sequenceDiagram
    autonumber
    actor P as Inspector proponente
    actor V as Inspector verificador
    actor R as Revisor
    participant API as API Express
    participant DB as MongoDB
    participant EV as DomainEvent
    participant N as Notification

    P->>API: POST /api/interventions
    API->>DB: insert Intervention proposed
    API->>EV: insert intervention.proposed
    R->>API: approve Intervention (If-Match)
    API->>DB: update approved
    API->>EV: insert intervention.approved
    P->>API: start + complete Intervention
    API->>DB: update completed + evidence
    V->>API: POST /api/interventions/:id/verify
    API->>API: require verifier != executor + evidence available
    API->>DB: update verified
    API->>EV: insert intervention.verified
    R->>API: POST /api/inspections/:id/close (If-Match)
    API->>API: require every requiresIntervention has verified
    API->>DB: transaction: Inspection closed + Location projection
    API->>EV: insert inspection.closed + conservation.projected
    API->>N: notify reporter and inspector
    API-->>R: 200 Inspection + projection
```

### S-06 — Acceso a evidencia

```mermaid
sequenceDiagram
    autonumber
    actor A as Inspector autorizado
    participant API as API Express
    participant DB as MongoDB
    participant ST as Almacenamiento privado
    participant LOG as EvidenceAccessLog

    A->>API: GET /api/evidence/:id?purpose=inspeccion
    API->>DB: load Evidence + owner
    API->>API: authorize(evidence.read.assigned)
    API->>API: require scanStatus=available
    API->>ST: read private file
    API->>API: verify sha256
    API->>LOG: append view (actor, ip, ua, purpose)
    API-->>A: 200 binary (private, no-store)
```

### S-07 — Ticket de realtime y reconexión

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario autenticado
    participant SPA as Angular SPA
    participant API as API Express
    participant RT as Socket.IO
    participant DB as MongoDB

    U->>SPA: Abre la aplicación
    SPA->>API: POST /api/realtime/ticket
    API->>API: sign ticket (60 s, jti, tokenVersion)
    API-->>SPA: 201 ticket
    SPA->>RT: connect(auth: { ticket })
    RT->>API: consume jti (single-use)
    RT->>RT: join user:<id> (server-side)
    RT-->>SPA: connected
    API->>DB: persist Notification
    API->>RT: emit notification.created
    RT-->>SPA: notification.created + ack
    SPA->>RT: reconnect(lastCursor)
    RT->>DB: query notifications > cursor
    RT-->>SPA: replay missed notifications
```

### S-08 — Consulta RAG con citas y abstención

```mermaid
sequenceDiagram
    autonumber
    actor U as Visitante o inspector
    participant API as API Express
    participant RAG as Recuperación léxica
    participant CMP as Compositor extractivo
    participant VAL as Validador de citas
    participant DB as MongoDB

    U->>API: POST /api/assistant/{tourist|inspection}/query
    API->>API: authorize + rate limit
    API->>RAG: normalize + search(question, filters)
    RAG->>DB: $text + metadata filters
    DB-->>RAG: chunks with page/section/sourceLevel
    alt evidencia suficiente
        RAG->>CMP: top-k + source policy
        CMP-->>VAL: answer + citation candidates
        VAL->>VAL: validate chunk, literal quote, page and level
        VAL-->>API: answer + citations
        opt asistente técnico autenticado
            API->>DB: store Conversation/Message
        end
        API-->>U: 200 answer + citations
    else sin evidencia o cita inválida
        API-->>U: 200 abstained=true + abstentionReason
    end
```

### S-09 — Visita 360° con fallback

```mermaid
sequenceDiagram
    autonumber
    actor U as Visitante
    participant SPA as Angular SPA
    participant API as API Express
    participant FS as Derivado privado
    participant FB as Fallback estático

    U->>SPA: Abre /panoramas/:id
    SPA->>API: GET /api/panoramas/:id
    API->>API: require published + visibility=public
    API-->>SPA: escena + hotspots + créditos + fallback
    SPA->>FB: muestra imagen fija, alt y descripción
    U->>SPA: pulsa «Activar vista 360°»
    SPA->>API: GET /api/panoramas/:id/image
    API->>FS: lee derivado y verifica checksum
    alt derivado e integridad correctos
        API-->>SPA: imagen WebP equirectangular
        SPA->>SPA: crea renderer WebGL y pinta hotspots
    else sin WebGL, error de red o checksum alterado
        SPA->>FB: conserva el fallback e informa
    end
    U->>SPA: flechas / zoom / enlaces de hotspots
    SPA->>SPA: mueve cámara o navega a la escena
```

### S-10 — Consulta e importación del catálogo patrimonial

```mermaid
sequenceDiagram
    autonumber
    actor A as Público o personal
    participant OP as Operador
    participant API as API Express
    participant DB as MongoDB

    OP->>DB: seedHeritageAssets.js con fuente oficial
    OP->>DB: valida código, tipo, geometría y sourceRefs
    A->>API: GET /api/heritage-assets
    API->>DB: find({ status: 'active', deletedAt: null })
    API-->>A: 200 activos del catálogo
```

## 5. Contrato de errores estables

| HTTP | Código | Cuándo | Recuperación |
|---:|---|---|---|
| 400 | `VALIDATION_ERROR` | Datos inválidos o faltantes. | Corregir campos; `details` indica cuáles. |
| 400 | `INVALID_IDENTIFIER` | ObjectId mal formado. | Corregir el identificador. |
| 400 | `REAUTHENTICATION_REQUIRED` | Falta la contraseña actual en una operación sensible. | Enviar `currentPassword`. |
| 400 | `INVALID_CURRENT_PASSWORD` | Contraseña actual incorrecta. | Reintentar con la contraseña correcta. |
| 401 | `AUTHENTICATION_REQUIRED` | Falta token o sesión. | Iniciar sesión. |
| 401 | `ACCOUNT_UNAVAILABLE` | Cuenta inexistente o desactivada. | Contactar al administrador. |
| 401 | `SESSION_REVOKED` | `tokenVersion` desactualizado. | Volver a iniciar sesión. |
| 403 | `PASSWORD_CHANGE_REQUIRED` | Cambio obligatorio pendiente. | Cambiar contraseña. |
| 403 | `FORBIDDEN` | Capacidad insuficiente o recurso ajeno. | Solicitar acceso; no revela existencia. |
| 404 | `NOT_FOUND` | Recurso inexistente o no visible. | Verificar identificador. |
| 409 | `INVALID_TRANSITION` | Transición no permitida. | Recargar estado y elegir acción válida. |
| 409 | `VERSION_CONFLICT` | `If-Match` no coincide. | Recargar y reintentar. |
| 428 | `PRECONDITION_REQUIRED` | Falta `If-Match` en transición crítica. | Enviar la versión actual. |
| 409 | `IDEMPOTENCY_CONFLICT` | Misma clave con cuerpo distinto. | Usar otra clave o corregir el cuerpo. |
| 409 | `REPORT_ALREADY_CONVERTED` | El reporte ya tiene inspección. | Abrir la inspección existente. |
| 409 | `REPORT_NOT_ACCEPTED` | Conversión desde un estado inválido. | Triar y aceptar primero. |
| 409 | `INSPECTION_EMPTY` | Envío sin hallazgos ni declaración. | Registrar hallazgo o declarar “sin hallazgos”. |
| 409 | `INSPECTION_FINDING_LIMIT` | Más de 50 hallazgos. | Cerrar la inspección y abrir otra. |
| 409 | `SELF_REVIEW_FORBIDDEN` | Revisor = inspector. | Asignar otro revisor. |
| 409 | `SELF_APPROVAL_FORBIDDEN` | Aprobador = proponente. | Asignar otro revisor. |
| 409 | `SELF_VERIFY_FORBIDDEN` | Verificador = ejecutor. | Asignar otro verificador. |
| 409 | `CLOSURE_REQUIRES_VERIFIED_INTERVENTION` | Falta intervención verificada. | Verificar la intervención o justificar. |
| 409 | `EVIDENCE_REQUIRED` | Falta evidencia para completar/verificar. | Subir evidencia disponible. |
| 409 | `EVIDENCE_QUARANTINED` | Evidencia en cuarentena. | Revisar el archivo; no se sirve. |
| 409 | `EVIDENCE_INTEGRITY_FAILED` | Hash no coincide. | Alertar a soporte; no reintentar a ciegas. |
| 409 | `LEGAL_HOLD_ACTIVE` | Borrado bloqueado por retención legal. | Esperar liberación autorizada. |
| 413 | `EVIDENCE_TOO_LARGE` | Archivo supera el límite. | Reducir tamaño. |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Firma/MIME no permitido. | Usar JPEG, PNG, WebP o PDF válido. |
| 422 | `UNPROCESSABLE_ENTITY` | El archivo no se puede decodificar. | Reemplazar el archivo. |
| 429 | `RATE_LIMITED` | Cuota de API o asistente. | Esperar y reintentar. |
| 503 | `EVIDENCE_SCAN_UNAVAILABLE` | No hay antimalware en producción. | Subida desactivada; contactar soporte. |
| 503 | `AUDIT_REQUIRED` | No se pudo registrar auditoría obligatoria. | Reintentar; la operación fue revertida. |
| 401 | `REALTIME_TICKET_REQUIRED` | Handshake sin ticket. | Solicitar ticket. |
| 401 | `REALTIME_TICKET_INVALID` | Firma o claims inválidos. | Solicitar ticket nuevo. |
| 401 | `REALTIME_TICKET_EXPIRED` | Ticket vencido. | Solicitar ticket nuevo. |
| 401 | `REALTIME_TICKET_USED` | Ticket reutilizado. | Solicitar ticket nuevo. |
| 403 | `REALTIME_FORBIDDEN` | Sala o recurso no autorizado. | No reintentar; verificar asignación. |
| 409 | `LAST_ADMIN_PROTECTED` | Se intenta degradar/desactivar al último admin. | Asignar otro admin primero. |
| 409 | `SELF_DEMOTION_FORBIDDEN` | Admin intenta quitarse el rol. | Otro admin debe hacerlo. |
| 409 | `SELF_DEACTIVATION_FORBIDDEN` | Admin intenta desactivarse. | Otro admin debe hacerlo. |

El sobre es siempre:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Los datos enviados no son válidos",
    "details": ["La descripción es obligatoria"]
  }
}
```

`details` es opcional; no incluye secretos, rutas internas ni trazas.

## 6. Matriz de pruebas por caso

| Caso | Prueba mínima | Tipo |
|---|---|---|
| UC-01 | Crear con/sin evidencia; IDOR; idempotencia. | Integración + E2E. |
| UC-02 | Solo propios; paginación; 404 ajeno. | Integración. |
| UC-03 | Aceptar, rechazar, cerrar; motivo; versión. | Unidad + integración. |
| UC-04 | Conversión única; reintento; estado inválido. | Integración. |
| UC-05 | Activo archivado; inspector inválido; admin denegado. | Integración. |
| UC-06 | Hallazgos; límite; evidencia; inspector B. | Integración + E2E. |
| UC-07 | Sin hallazgos; con declaración; versión. | Unidad + integración. |
| UC-08 | Auto-revisión; devolución; resultado; severidad. | Unidad + integración. |
| UC-09 | Hallazgo ajeno; auto-aprobación; rechazo. | Integración. |
| UC-10 | Auto-verificación; sin evidencia; cuarentena. | Integración. |
| UC-11 | Cierre sin intervención; con intervención; proyección. | Unidad + integración + E2E. |
| UC-12 | Dueño; inspector asignado; admin; hash; log. | Integración + seguridad. |
| UC-13 | Ticket; salas; duplicados; reconexión; carga. | Integración + carga. |
| UC-14 | Cita válida; abstención; etiqueta E; rate limit. | Unidad + integración. |
| UC-15 | Fuente A/B/C; sin fuente; inyección; sin escritura. | Unidad + adversarial. |
| UC-16 | Publicado; inspección oculto; fallback; teclado. | E2E + accesibilidad. |
| UC-17 | Derechos; checksum; versión; retiro. | Integración. |
| UC-18 | Dry-run; apply; idempotencia; backup. | Script + operación. |
| UC-19 | Código único; UNESCO con fuente; archivado; admin sin inspección. | Integración. |
| UC-21 | Crear, editar, enviar, aprobar y rechazar; autor no revisa; ficha cambiada. | Integración + E2E. |
| UC-22 | Crear, aceptar, rechazar y reabrir; autor no revisa; propuesta vinculada resuelve; admin/inspector 403. | Integración + E2E. |
| UC-23 | Editar con motivo y versión; snapshot; inspector/historiador 403; UNESCO sin fuente; geometría inválida. | Integración + E2E. |

## 7. Trazabilidad y pendientes

- Cada caso referencia HU/RF en el catálogo.
- Las capacidades se contrastan con [`RBAC.md`](./RBAC.md); cualquier cambio de matriz debe
  actualizar este documento.
- **OI-01:** HU-23 (historiador registra fuentes) vs. CAP-25 `source.manage` (solo admin).
  Resolver antes de implementar Fase 5.
- **OI-02:** no existe capacidad `intervention.approve`; se propone usar `inspection.review`
  con actor distinto del proponente (FD-05). Confirmar antes de Fase 3.
- **OI-03:** el plan no define un endpoint de aprobación de intervención; el contrato
  [`openapi.yaml`](../openapi.yaml) debe incluirlo o reemplazarlo por una transición desde
  `POST /api/interventions/:id/verify` con un paso previo. Se propone
  `POST /api/interventions/:id/approve`.
- **OI-04:** la política de retención (D-23) y la identidad del reportante (D-17) siguen
  pendientes.
