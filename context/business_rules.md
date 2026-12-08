# Reglas de negocio vigentes

Estas reglas se resumen de la implementación y documentación del proyecto; no se atribuyen
a una unidad académica.

## Usuarios y permisos

- Los roles definidos son `user`, `historian`, `inspector` y `admin`. Solo `admin` accede
  a `/api/admin`; las rutas de conservación y evidencia se
  autorizan por capacidad y, además, por propietario o asignación del recurso.
- Las rutas bajo `/api/admin` requieren autenticación y rol `admin`.
- La interfaz `/admin/usuarios` permite cambiar rol, activar o desactivar cuentas y revocar
  sesiones. Exige la contraseña actual del administrador, revoca las sesiones del afectado y
  audita de forma obligatoria. El último admin y la propia cuenta están protegidos.
- Las rutas privadas de perfil y check-in requieren autenticación.
- El perfil y sus imágenes privadas pertenecen al usuario autenticado; no son recursos
  públicos.

## Cuentas, correo y consentimiento

- `POST /api/auth/register` crea la cuenta en `pending_email` y no emite sesión ni cookie.
- La cuenta solo pasa a `active` después de verificar el correo y aceptar, en dos casillas
  separadas, los Términos y la Política de Privacidad vigentes.
- Los tokens de verificación y consentimiento son de un solo uso, se guardan hasheados y
  vencen a las 24 horas y 30 minutos, respectivamente.
- Cada aceptación guarda la versión, el hash del documento, la fecha/hora del servidor, el
  correo verificado y evidencia de red. Los registros son append-only.
- Cambiar el texto de un documento exige una versión nueva. Si el perfil legal vigente no
  coincide, las escrituras autenticadas responden `LEGAL_RECONSENT_REQUIRED` hasta que el
  usuario acepte la nueva versión.
- El servicio no solicita RIF, cédula, pasaporte, teléfono, domicilio, fecha de nacimiento ni
  datos bancarios. El operador tampoco publica RIF porque no realiza actividad comercial.
- El check-in valida la geocerca con la posición recibida, pero guarda coordenadas
  redondeadas; las imágenes de avatar, POI y check-in se re-codifican sin EXIF/GPS.
- Ninguna imagen se publica sin autor, licencia y origen verificables. El seeder excluye las
  pendientes y `npm --prefix projects/backend run audit:images` falla si reaparecen.
- La evidencia de consentimiento y su red se conservan hasta 5 años; las cuentas no
  verificadas se eliminan a los 7 días. La purga se ejecuta con `legal:purge`.
- La eliminación de cuenta es autoservicio para el rol `user`: exige contraseña actual y la
  palabra `ELIMINAR`, borra el contenido personal, revoca sesiones y anonimiza la cuenta. Los
  roles administrativos o institucionales se gestionan con un administrador. Los registros de
  consentimiento se conservan por el plazo legal.

## Roles y matriz RBAC

Detalle completo, reglas por recurso y migración en
[`../infra-docs/anexos/RBAC.md`](../infra-docs/anexos/RBAC.md) (versión 1.7). La autorización
se aplica en el servidor; los guards de Angular solo mejoran la experiencia.

| Rol de sistema | Etiqueta visible | Propósito | Estado |
|---|---|---|---|
| `user` | Turista | Consulta, check-in y aporte de evidencia a reportes abiertos del personal. | Vigente |
| `historian` | Historiador | Historia, fuentes y contenido editorial; sin curaduría 360°. | Rol asignable; permisos aplicados por capacidad donde existe endpoint |
| `inspector` | Inspector | Triaje, inspección, hallazgos e intervenciones sobre activos existentes. | Rol asignable; no crea activos |
| `admin` | Administrador | Cuentas, roles, catálogo oficial, curaduría 360°, moderación y auditoría. | Vigente |

Matriz rol × capacidad (política objetivo; el estado de implementación está en `../infra-docs/anexos/RBAC.md` §6):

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

Un admin no puede usar su rol para inspeccionar, confirmar severidad ni cerrar una inspección. Un inspector no puede revisar su propia inspección ni verificar una intervención que él mismo ejecutó.

El catálogo patrimonial es de solo lectura desde la aplicación: `GET /api/heritage-assets`
devuelve los activos activos y el alta se realiza con `seedHeritageAssets.js` o un importador
con fuente oficial. No existe `POST /api/heritage-assets` ni `asset.manage`. La designación
patrimonial la dicta la autoridad competente, no un usuario.

La curaduría 360° completa —crear, editar, aprobar, publicar y archivar— es exclusiva de
`admin`. El historiador no accede a `/admin/panoramas` ni a la antigua `/curaduria/panoramas`;
la API le responde `403`.

El turista no conserva historial de reportes ni lee evidencia de terceros. Su único acceso al dominio de conservación es `/evidencias`: lista reportes abiertos de historiadores e inspectores y adjunta evidencia a uno de ellos. Los reportes de administradores, turistas, rechazados o cerrados no aparecen y responden `404`. La evidencia ciudadana queda disponible tras el análisis de seguridad y comparte el máximo de 10 archivos por reporte.

## Reportes de conservación

- Un reporte tiene **exactamente un destino**: un activo patrimonial o un POI. No se aceptan
  ambos ni ninguno.
- El formulario web no captura latitud, longitud ni precisión. El destino es el POI o activo
  donde ocurre el problema. Los campos GPS se conservan opcionales para Telegram y clientes
  heredados.
- Al crear un reporte se pueden adjuntar hasta 10 imágenes JPEG/PNG/WebP o PDF de 10 MB. La
  carga usa `POST /evidence` con `ownerType=Report` y el permiso `report.evidence.attach`.
- El admin puede eliminar lógicamente cualquier reporte con un motivo obligatorio y
  restaurarlo después. El borrado conserva evidencia, eventos e inspecciones para auditoría.
- Un reporte nuevo notifica por Socket.IO y correo a inspectores y admins activos, excluyendo
  al autor. Un cambio de estado notifica al reportante. El correo es best-effort: un fallo de
  SMTP no revierte el reporte.
- Los reportes histórico-documentales del historiador viven en una cola propia, separada de
  conservación; su corrección se hace con la mesa editorial y no crea inspecciones.

## Mesa editorial del historiador

- Solo el rol `historian` accede a `/contenido` y a `/api/content` con `content.edit` y
  `content.review`. El admin y el inspector reciben `403`.
- Una propuesta se crea sobre un POI publicado y guarda un snapshot de la ficha. Estados:
  `draft`, `submitted`, `approved` y `rejected`.
- Solo el autor edita y envía su propuesta. Otro historiador con `content.review` la aprueba
  o rechaza; el autor no puede revisar la suya.
- La aprobación aplica únicamente los campos editoriales y actualiza `contentReviewedAt`.
  No modifica coordenadas, categoría, estado, imágenes ni conservación.
- Si la ficha cambió desde el snapshot, la aprobación responde `409 CONTENT_STALE` y no
  aplica cambios. La propuesta debe rehacerse.
- La aprobación es transaccional y deja auditoría obligatoria. El envío y la decisión
  notifican por Socket.IO y correo de forma best-effort.

## Reportes histórico-documentales

- Solo el rol `historian` accede a `/contenido/reportes` y a `/api/historical-reports` con
  `historical.report.create` y `historical.report.review`. El admin y el inspector reciben
  `403`.
- Un reporte se crea sobre un POI publicado con una categoría (`missing_source`, `date`,
  `attribution`, `rights`, `classification` u `other`), prioridad y hasta 5 fuentes URL.
  Estados: `open`, `accepted`, `rejected` y `resolved`.
- El autor edita un reporte abierto o rechazado; al editar uno rechazado vuelve a `open`.
  Otro historiador lo acepta o rechaza; el autor no puede revisar el suyo. El rechazo exige
  un motivo de al menos 10 caracteres.
- Un reporte aceptado se corrige con una `ContentProposal` vinculada. La propuesta exige que
  el reporte siga aceptado y que el destino coincida. La aprobación de la propuesta resuelve
  el reporte en la misma transacción y deja auditoría obligatoria.
- El reporte no captura GPS, no usa `Report`, `Inspection` ni `Evidence` y no comparte estados
  con conservación. Un reporte resuelto no se reabre; una nueva incidencia crea otro reporte.

## Activos patrimoniales

- Un activo se carga desde una fuente oficial y se enlaza opcionalmente a un POI.
- El inspector y el historiador solo consultan el catálogo. El admin corrige la ficha técnica
  con `asset.edit`, `If-Match`, un motivo de al menos 10 caracteres, versión y auditoría; no
  crea ni archiva activos desde la web.
- Cada edición crea `HeritageAssetVersion` con snapshot, campos, motivo y actor. `code`,
  `locationId`, `status`, `notes` y `createdBy` no cambian desde la edición técnica.
- Un estado UNESCO `inscribed` o `buffer_zone` exige al menos una fuente verificable.
- Si falta un activo, el inspector registra un hallazgo o solicitud de inventario. La
  incorporación se hace por seed o importación controlada.
- Los campos `unescoStatus` y `protectionLevel` solo cambian con una fuente verificable; el
  seed rechaza una inscripción UNESCO sin `sourceRefs`.

## Puntos de interés

- El catálogo público debe excluir POI archivados, eliminados, provisionales y excluidos
  del catálogo.
- Para publicar un POI, no debe ser provisional y debe tener fecha de verificación de
  coordenadas.
- La fecha de revisión documental no equivale a una inspección o verificación en campo.
- La historia editorial y sus fuentes deben gestionarse separadas de la fuente cartográfica.
- No asignar un estado de conservación como hecho verificado sin evidencia; los POI del
  catálogo documentado están en estado `unknown`.
- La clasificación patrimonial se registra en `patrimonialStatus` (D-24, aceptada el
  2026-11-20); la etiqueta `unesco` no prueba pertenencia al bien y `sin_clasificar` no
  autoriza afirmar patrimonio.

## Check-in

- Un check-in se asocia a un POI y a un usuario, con QR y geocerca validados por el servidor.
- Un usuario no puede registrar dos veces el mismo POI.
- El QR de un lugar es estable y reimprimible: el mismo lugar y la misma versión producen el
  mismo código. Reimprimir o descargar no invalida las copias colocadas.
- Solo una invalidación explícita del administrador cambia el QR e invalida las copias
  anteriores. No hay caducidad por tiempo.
- Los QR emitidos antes del esquema estable se siguen aceptando mediante su hash hasta que el
  lugar se invalide.
- La foto del check-in es opcional y se almacena como contenido privado.
- El escáner debe funcionar con cámara o con una foto del QR; la cámara exige HTTPS fuera de
  localhost.

## Asistentes RAG (implementados)

- El asistente turístico está activo con un corpus curado, citas verificables y abstención.
  El asistente técnico está activo para `admin`, `historian` e `inspector` con
  `assistant.inspection` y `RAG_TECHNICAL_ENABLED=true`; no es accesible para turistas.
- `historian`, `inspector` y `admin` tienen `assistant.inspection`; el turista y el visitante
  no. En Telegram, `/tecnico` exige una cuenta vinculada con esa capacidad y sin cambio de
  contraseña pendiente; `/guia` vuelve al corpus turístico. El MCP revalida la capacidad.
- RAG v1 es extractivo y sin proveedor externo: responde con citas literales de máximo 25
  palabras o hechos estructurados verificados, o se abstiene.
- La respuesta se decide por entidad y aspecto: si la evidencia cubre solo una parte, se
  responde de forma parcial y se declara el límite; si la pregunta no es de Coro, Falcón ni su
  patrimonio, se abstiene sin citar fuentes. Las instrucciones que intentan cambiar las reglas
  se rechazan.
- Chivito reconoce saludos venezolanos («qlq», «epale», «quihubo», «hablame»), identidad y
  «¿cómo estás?»; responde con su presentación y tres sugerencias. Tapia, adobe, bahareque y
  albañilería de tierra se derivan al asistente técnico.
- El asistente técnico usa fuentes A/B/C `final` y contexto C con fragmentos
  `assistantScopes: technical`; S-024/S-025 están etiquetadas solo para el técnico. Evalúa
  aspectos técnicos, responde parcial o se abstiene cuando el aspecto no está documentado. El
  turístico usa A–D y E etiquetada, sin búsqueda externa en vivo.
- La ingesta es por CLI y manifiestos; no hay subida de PDF en v1.
- Chivito conserva hasta seis preguntas y respuestas turísticas, con sus citas si las hubo,
  por 24 horas desde la última interacción para atender peticiones de fuentes; el asistente
  técnico conserva sus conversaciones 90 días.
- Las rutas son recomendaciones y datos de acceso registrados: no hay navegación giro a giro
  ni cálculo de rutas por calles.
- Los horarios solo se responden con una fuente publicada y fechada; sin ella se responde
  «Sin horarios confirmados».

## Referencias de detalle

- [Reglas editoriales y publicación de POI](../infra-docs/PRODUCTO.md)
- [Autenticación, sesiones y perfil](../infra-docs/PRODUCTO.md)
- [Check-in, QR e insignias](../infra-docs/PRODUCTO.md)
- Detalle técnico: [`POI.md`](../infra-docs/anexos/POI.md),
  [`AUTENTICACION.md`](../infra-docs/anexos/AUTENTICACION.md) y
  [`AVENTURAS.md`](../infra-docs/anexos/AVENTURAS.md).
- Implementación de permisos: `projects/backend/api/admin/adminRoutes.js` y
  `projects/backend/middlewares/auth.js`.
