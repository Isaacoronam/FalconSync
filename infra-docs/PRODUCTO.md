# PRODUCTO.md — FalconSync

## 1. Propósito

FalconSync combina una experiencia turística pública con herramientas internas de
conservación patrimonial. El visitante descubre Coro y Falcón; el personal autorizado reporta
daños, inspecciona, documenta hallazgos y verifica intervenciones; el administrador gobierna
cuentas, catálogo, fuentes, panoramas y auditoría.

La regla de producto que ordena todo: **no se afirma un estado de conservación sin una
inspección revisada y cerrada**. Un reporte abierto no cambia el estado público.

## 2. Actores

| Actor | Puede |
|---|---|
| Visitante | Ver catálogo, mapa, fichas, 360° y consultar a Chivito. |
| `user` / Turista | Registrarse, verificar correo, consentir, iniciar sesión, editar perfil, hacer check-in, ganar insignias y aportar evidencia a reportes abiertos. |
| `historian` | Editar y revisar contenido histórico y gestionar fuentes. No inspecciona ni cura panoramas 360°. |
| `inspector` | Triar reportes, inspeccionar activos existentes, registrar hallazgos, proponer/verificar intervenciones y cerrar. No crea activos. |
| `admin` | Gestionar cuentas, roles, catálogo oficial, fuentes, curaduría 360° y auditoría. No inspecciona por defecto. |
| Operador | Desplegar, respaldar, monitorear y recuperar el servicio. |

## 3. Capacidades vigentes

| Capacidad | Estado | Detalle |
|---|---|---|
| Catálogo de POI y mapa | Implementado | 25 publicados + 1 borrador fuera de catálogo en el seed. |
| Ficha editorial | Implementado | Qué es, historia, datos de visita, fuentes, imágenes y verificación. |
| Cuenta y sesión | Implementado | Registro, verificación de correo, consentimiento, login, refresh y logout. |
| Perfil privado | Implementado | Datos, avatar, insignias y galería de check-in. |
| Check-in por QR | Implementado | QR estable reimprimible, geocerca en servidor, cámara/foto y un check-in por usuario y POI. |
| Insignias | Implementado | Una por POI; medallón de categoría como respaldo. |
| Aventuras/recorridos | Parcial | Backend conservado por compatibilidad; la UI turística fue retirada. |
| Panel administrativo | Implementado | POI, imágenes, usuarios, roles, auditoría, aventuras y QR. |
| Conservación | Implementado | Activo, reporte, inspección, hallazgo, intervención y cierre. |
| Catálogo patrimonial | Implementado | 10 activos cargados por seed oficial; sin alta libre desde la web. |
| Evidencia privada | Implementado | Hash, acceso autorizado y auditoría; antimalware pendiente. |
| Visitas 360° | Implementado | 23 escenas publicadas, hotspots, fallback y API. |
| Chivito (RAG turístico) | Implementado | Saludos venezolanos, identidad, parciales transparentes, derivación técnica y abstención fuera de alcance. |
| Chivito técnico | Implementado para roles | Admin, historiador e inspector con `assistant.inspection`; corpus S-002/S-024/S-025. |
| Telegram/MCP | Implementado (MVP) | Guía, lugares, rutas, vinculación y reportes. |
| Notificaciones en tiempo real | Implementado | Socket.IO con ticket de 60 s, notificación persistida y correo best-effort. |
| Reportes moderados por admin | Implementado | Borrado lógico con motivo, papelera y restauración. |
| App Android | No implementado | Solo esqueleto. |

## 4. Catálogo y mapa

- El catálogo público excluye POI archivados, eliminados, provisionales o fuera de catálogo.
- Para publicar un POI no debe ser provisional y debe tener fecha de verificación de
  coordenadas.
- La fecha de revisión documental no es una inspección de campo.
- La historia editorial y sus fuentes se gestionan separadas de la fuente cartográfica.
- La clasificación patrimonial se registra en `patrimonialStatus`; la etiqueta `unesco` no
  prueba pertenencia al bien.
- Los estados de conservación solo se muestran si hay inspección revisada y cerrada; si no,
  se muestra «Sin inspección verificada».
- El mapa está limitado al rectángulo de Falcón y usa teselas de OpenStreetMap.
- Los filtros públicos incluyen categoría, circuito, etiqueta y cercanía.

## 5. Cuenta, perfil y consentimiento

- El registro crea la cuenta en `pending_email`; no emite sesión.
- La cuenta pasa a `active` tras verificar el correo y aceptar, en dos casillas separadas,
  Términos y Privacidad.
- Los tokens de verificación y consentimiento son de un solo uso, se guardan hasheados y
  vencen a las 24 horas y 30 minutos, respectivamente.
- Cada aceptación guarda versión, hash del documento, fecha del servidor, correo verificado y
  evidencia de red; los registros son append-only.
- Si cambia la versión legal, las escrituras autenticadas responden
  `LEGAL_RECONSENT_REQUIRED` hasta aceptar la nueva versión.
- No se solicitan RIF, cédula, pasaporte, teléfono, domicilio, fecha de nacimiento ni datos
  bancarios.
- El perfil es privado: no hay ruta pública por `username`.
- El avatar y las fotos de check-in viven en almacenamiento privado y solo los ve su dueño.
- La eliminación de cuenta es autoservicio para `user`, exige contraseña y `ELIMINAR`,
  anonimiza la cuenta y conserva la evidencia legal.

## 6. Check-in, QR e insignias

- El check-in se asocia a un POI y a un usuario; el servidor valida QR y geocerca.
- Un usuario no puede registrar dos veces el mismo POI.
- El token QR es estable y reimprimible: se calcula con HMAC a partir del POI y su versión, y
  solo una invalidación explícita del administrador cambia el código. No caduca por tiempo.
- Los QR emitidos antes del esquema estable se aceptan por su hash hasta que el lugar se
  invalide; no se requiere reimprimir el catálogo.
- El escáner funciona con cámara (jsQR) o con una foto del QR; la cámara exige HTTPS fuera de
  localhost.
- La geocerca se calcula con Haversine en el servidor; el cliente no decide.
- La foto de check-in es opcional y privada.
- Cada check-in válido otorga la insignia del POI; la operación es idempotente.
- La celebración de Chivito solo aparece con `201` e insignia nueva; nunca en error,
  duplicado, QR inválido o fuera de geocerca.
- Las rutas y el progreso de aventuras se conservan en la API por compatibilidad, pero la
  experiencia turística vigente es por POI. `/aventuras*` redirige a `/lugares`.

## 7. Panel administrativo

- `/admin` es exclusivo de `admin`; `/inspecciones` es para inspector/revisor; `/reportes`
  para personal con `report.read.own`; `/evidencias` es la cola segura del turista.
- El panel permite crear, editar, publicar, archivar y restaurar POI; gestionar imágenes,
  generar, reimprimir e invalidar QR, administrar usuarios y consultar auditoría.
- Las rutas `/api/admin/*` exigen autenticación, cuenta activa, `tokenVersion`, contraseña
  cambiada y rol `admin`.
- El último administrador activo no puede degradarse ni desactivarse; ningún admin puede
  autodegradarse.
- Todo cambio de rol o estado revoca sesiones, incrementa `tokenVersion` y se audita.
- Las imágenes se validan por firma binaria, MIME, dimensiones y tamaño; se re-codifican para
  eliminar EXIF/GPS.
- El borrado de POI es lógico; si está en uso responde `LOCATION_IN_USE`.

## 8. Conservación

Flujo implementado:

```text
Reporte recibido → triaje → aceptado → inspección → hallazgos → intervención → verificación → cierre
```

- Un reporte no es un diagnóstico y conserva su historial aunque se rechace o cierre.
- Una inspección enviada la revisa una persona distinta de quien la envió.
- La severidad propuesta la fija el inspector; la confirmada, solo el revisor.
- El cierre exige intervención verificada para todo hallazgo que la requiera.
- El estado público se deriva de la última inspección revisada y cerrada.
- La evidencia es privada, con SHA-256, acceso auditado y retención.
- En producción, la subida de evidencia se bloquea si no hay antimalware.
- El formulario web reporta sobre un único activo o POI, sin latitud, longitud ni precisión;
  acepta hasta 10 imágenes JPEG/PNG/WebP o PDF de 10 MB.
- El admin elimina reportes con motivo y los restaura desde la papelera; el borrado es lógico y
  conserva evidencia, eventos e inspecciones.
- El catálogo patrimonial se carga desde una fuente oficial con `seedHeritageAssets.js`; ni el
  inspector ni el admin pueden declarar un activo nuevo desde la web.
- La ficha técnica de un activo se corrige desde `/admin/activos` con `asset.edit`, `If-Match`,
  un motivo obligatorio y versionado. Cada edición crea `HeritageAssetVersion` con snapshot y
  auditoría; el alta y el archivo siguen fuera de la web.
- Un reporte nuevo avisa por Socket.IO y correo a inspectores y admins activos; un cambio de
  estado avisa al reportante.
- La mesa editorial del historiador está implementada en `/contenido`: crea propuestas sobre
  fichas publicadas, las envía a revisión y otro historiador las aprueba o rechaza. La
  aprobación aplica solo campos editoriales, deja auditoría y detecta si la ficha cambió
  (`CONTENT_STALE`). No se editan coordenadas, categorías ni datos de conservación.
- El historiador no revisa su propia propuesta; la revisión por pares es obligatoria.
- Los reportes histórico-documentales están implementados en `/contenido/reportes`: registran
  fuente faltante, fecha, atribución, derechos o clasificación sobre un POI publicado, con una
  cola propia y revisión por otro historiador. Un reporte aceptado se corrige con una propuesta
  editorial vinculada; la aprobación de la propuesta resuelve el reporte en la misma
  transacción. No usan la cola de conservación, no capturan GPS y no adjuntan binarios.

Funciones previstas, en orden de prioridad:

1. Detección de duplicados por POI/activo y categoría en los últimos días.
2. Prioridad, antigüedad y SLA en la cola de triaje.
3. Línea de tiempo con comentarios internos y exportación a PDF.
4. Plantillas de inspección por tipo de activo y adjuntos por hallazgo.
5. Centro de notificaciones con preferencias por correo.
6. Panel de métricas de conservación para admin.

## 9. Visitas 360°

- El visitante abre una escena desde `/?panorama=:id`; también existe `/panoramas`.
- El visor es propio (WebGL), con hotspots, navegación por teclado y fallback estático.
- Solo se publican panoramas aprobados, con autoría, licencia, créditos, checksum y fallback.
- La curaduría 360° completa es exclusiva de admin: crear, editar, aprobar, publicar y archivar.
  El historiador no accede al panel ni a la API administrativa de panoramas.
- Los panoramas de inspección no se exponen en la API turística.
- Hay 23 escenas publicadas; Plaza Bolívar y Teatro Armonía no tienen escena propia.
- La escena de Plaza Bicentenario muestra personas y requiere revisión de derechos.
- Audio y contenido multilingüe son condicionales y no están implementados.

## 10. Chivito y asistentes

- Chivito es la voz del guía turístico; no es inspector, autoridad ni asistente técnico.
- El chat es HTTP/RAG, sin LLM externo ni WebSocket.
- Responde con extractos literales de hasta 25 palabras o hechos estructurados verificados,
  con citas y abstención.
- Si no hay evidencia, se abstiene con un motivo explícito; no inventa horarios, precios ni
  estados.
- Chivito técnico está activo para admin, historiador e inspector con `assistant.inspection`;
  la web lo muestra a esos roles, y Telegram lo expone con `/tecnico` solo a una cuenta
  vinculada con esa capacidad y sin cambio de contraseña pendiente. Evalúa aspectos técnicos,
  responde de forma parcial y se abstiene cuando el aspecto no está documentado. S-024/S-025
  están etiquetadas solo para el técnico.
- La personalidad de Chivito no altera hechos, citas ni abstención.

El detalle está en [`RAG.md`](RAG.md).

## 11. Telegram y MCP

- El bot permite `/vincular`, `/desvincular`, `/reportar`, `/misreportes`, `/cerca`, `/rutas`
  y `/privacidad`.
- La vinculación usa un código de 8 caracteres, hash, 10 minutos y un solo uso.
- Un Telegram por cuenta y una cuenta por Telegram.
- Los flujos personales solo funcionan en chat privado.
- Límites: 20 consultas/hora, 3 reportes/24 h y 10 intentos de vinculación/hora.
- Las fotos están desactivadas hasta disponer de antimalware.
- El modo por defecto es polling; el webhook es opcional y no está desplegado.

## 12. Identidad y UX

- La marca pública es FALCONSYNC.
- Chivito es la identidad del guía: logo circular, fondo de Médanos, avatar y poses.
- Los recursos se generan desde `projects/frontend/design/source/` con
  `npm run brand:assets`; los derivados se publican en `src/assets/brand/`.
- La interfaz aplica quince principios de diseño: una acción principal, mínimo ruido, sin
  patrones oscuros, consentimiento sin premarcar y mensajes claros.
- Los estados se comunican con texto, icono o patrón, nunca solo con color.
- Se respeta `prefers-reduced-motion`, el foco visible y la navegación por teclado.
- El correo transaccional usa imágenes CID, sin JavaScript ni píxeles de seguimiento.

## 13. Límites conocidos

- Verificación de campo de POI y derechos de 18 imágenes pendientes.
- 11 imágenes sin alternativa acreditada.
- Sin perfiles públicos ni moderación de fotos.
- Sin recuperación de contraseña, MFA, exportación de datos ni cambio de correo.
- Sin notificaciones de inspección.
- Sin reapertura de reportes documentales resueltos ni SLA automático para la cola documental.
- Sin rollback de versiones de activos ni archivo lógico desde la UI.
- Sin app Android.
- Sin audio ni multilingüe.
- Sin antimalware para evidencia.
- Sin hosting, TLS, backups ni monitoreo de producción.

## 14. Anexos de detalle

- [`anexos/POI.md`](anexos/POI.md) — catálogo, publicación, imágenes y QR.
- [`anexos/AUTENTICACION.md`](anexos/AUTENTICACION.md) — sesiones, consentimiento y roles.
- [`anexos/ADMINISTRACION.md`](anexos/ADMINISTRACION.md) — panel y API administrativa.
- [`anexos/AVENTURAS.md`](anexos/AVENTURAS.md) — check-in, QR e insignias.
- [`anexos/PERFIL.md`](anexos/PERFIL.md) — perfil, avatar y galería.
- [`anexos/360.md`](anexos/360.md) — diseño técnico del visor.
- [`anexos/DISENO-UX.md`](anexos/DISENO-UX.md) — experiencia y correo.
- [`anexos/IDENTIDAD.md`](anexos/IDENTIDAD.md) — marca y Chivito.
- [`anexos/INTEGRACION-TELEGRAM.md`](anexos/INTEGRACION-TELEGRAM.md) — bot y MCP.
- [`anexos/RBAC.md`](anexos/RBAC.md) — matriz completa de capacidades.
- [`anexos/LEGAL.md`](anexos/LEGAL.md) — consentimiento, retención y cookies.
- [`anexos/ASSETS-RIGHTS.md`](anexos/ASSETS-RIGHTS.md) — derechos de imágenes y audio.
