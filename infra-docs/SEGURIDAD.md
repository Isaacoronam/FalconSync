# Seguridad y modelo de amenazas — FALCONSYNC

| Campo | Valor |
|---|---|
| Versión | 1.0 |
| Fecha | 2026-11-28 |
| Estado | Línea base de Fase 0; controles marcados como planificados no están implementados |
| Documentos relacionados | [`REQUISITOS.md`](./REQUISITOS.md), [`OPERACION.md`](./OPERACION.md), [`RAG.md`](./RAG.md), [`anexos/RBAC.md`](./anexos/RBAC.md), [`anexos/LEGAL.md`](./anexos/LEGAL.md), [`anexos/ASSETS-RIGHTS.md`](./anexos/ASSETS-RIGHTS.md) |

> Este documento aplica criterios de seguridad al diseño. No declara que los controles
> planificados ya existan. El estado actual se contrasta con el código y se indica cuándo un
> control es una brecha conocida.

## 1. Activos

| Activo | Por qué importa |
|---|---|
| Credenciales y sesiones | Permiten suplantar cuentas y escalar privilegios. |
| Datos personales | Usuarios, correos, perfiles, reportantes e imágenes. |
| Reportes e inspecciones | Historia técnica y decisiones de conservación. |
| Evidencia fotográfica | Puede contener personas, ubicaciones y metadatos sensibles. |
| Eventos de dominio y auditoría | Cadena de custodia y trazabilidad. |
| Corpus RAG y fuentes | Derechos, citas y credibilidad. |
| Panoramas y audio | Derechos de autor, consentimiento y reputación. |
| Secretos de aplicación | JWT, base de datos, almacenamiento y proveedor externo. |
| Disponibilidad | Acceso público, operación de campo y confianza. |

## 2. Límites de confianza

```text
Navegador / cliente móvil web
        │  HTTPS, cookies, JWT en memoria
        ▼
API Express  ──────────────►  MongoDB
        │                        │
        │                        └── evidencia y eventos
        ├──────────────►  Almacenamiento privado
        ├──────────────►  Socket.IO (ticket)
        └──────────────►  Proveedor LLM / búsqueda externa (no en v1)
```

Fronteras:

- navegador ↔ API;
- API ↔ MongoDB;
- API ↔ almacenamiento público y privado;
- API ↔ clientes Socket.IO;
- consola administrativa ↔ API;
- CI/CD ↔ entornos;
- operador ↔ infraestructura.

## 3. Amenazas y mitigaciones

| ID | Amenaza | Vector | Impacto | Mitigación | Verificación |
|---|---|---|---|---|---|
| S-01 | Fuerza bruta o credential stuffing | Login | Suplantación | Limitador global por IP, límite por ruta y bloqueo progresivo por cuenta (15 s a 1 h); contraseña fuerte; auditoría | `auth.test.js` y `rateLimiters.test.js` |
| S-02 | Robo de sesión | XSS, malware, red | Suplantación | Refresh `httpOnly`, access en memoria, `SameSite=Strict`, CSP base en la SPA y helmet en la API | Build de producción y navegador real sin violaciones CSP |
| S-03 | Escalada de privilegios | Cambio de rol mal autorizado | Control total | Capacidades server-side, último admin, reautenticación, auditoría | Matriz RBAC y pruebas IDOR |
| S-04 | IDOR | Cambiar IDs de reportes, inspecciones o evidencia | Fuga de datos | Autorización por recurso, IDs no adivinables, 404/403 consistentes | Suites de autorización |
| S-05 | Archivo malicioso | Subida de imagen | RCE, XSS, malware | Validar firma, decodificar, límites, EXIF, antivirus, cuarentena | `evidence.test.js` |
| S-06 | Manipulación de evidencia | Reemplazo o borrado | Pérdida de cadena de custodia | SHA-256, almacenamiento privado, acceso auditado, retención | Verificación de hash y logs |
| S-07 | Fallo de auditoría silencioso | `recordAudit` best-effort | Sin trazabilidad | Evento obligatorio en transiciones críticas; fallar la operación | Pruebas de fallo de evento |
| S-08 | Sala Socket.IO no autorizada | Cliente elige sala | Fuga en tiempo real | Ticket, salas server-side, pertenencia, single-use | `realtime.test.js` |
| S-09 | Repetición o duplicado de eventos | Reenvío | Notificaciones falsas | `eventId` único, cursor, deduplicación | `realtime.test.js` |
| S-10 | Instrucciones embebidas en documento o consulta | Documento o pregunta | Respuesta manipulada | Sin generación libre; documentos tratados como datos, allowlist y sin herramientas de escritura | Conjunto adversario |
| S-11 | Fuga de datos a terceros | Contexto RAG | Privacidad | Embeddings locales; no se envían documentos a proveedores externos; minimización, acceso por recurso y retención | Revisión de payloads |
| S-12 | Cita inventada | Alucinación | Desinformación | Validación contra fragmentos, abstención | Evaluación dorada |
| S-13 | Fuga de secretos | Logs, repo, errores | Compromiso total | Variables de entorno, redacción, `.gitignore`, rotación | Escaneo y revisión |
| S-14 | Cadena de suministro | Dependencias | RCE, robo | Lockfiles, `npm audit`, revisión de cambios | CI y auditoría |
| S-15 | Denegación de servicio | Carga, uploads, consultas | Indisponibilidad | Rate limit, límites de tamaño, timeouts, proxy, cuotas | Prueba de carga |
| S-16 | SSRF | Búsqueda externa o URL | Acceso interno | Allowlist de dominios, egress control, sin URLs arbitrarias | Pruebas de integración |
| S-17 | Inyección de logs | Datos de usuario | Falsificación | Logs estructurados, escape, sin concatenar | Revisión de logs |
| S-18 | Exposición de backups | Almacenamiento | Pérdida total | Cifrado, acceso mínimo, separación de cuentas, restauración | Simulacro |
| S-19 | CSRF | Cookies | Acciones no deseadas | `SameSite=Strict`, CORS allowlist, origen confiable | Pruebas de origen |
| S-20 | Amenaza interna | Operador o admin | Abuso | Menor privilegio, separación de funciones, auditoría, break-glass | Revisión de accesos |
| S-21 | Fuga de evidencia por URL pública | `/api/uploads` | Exposición | Evidencia fuera del prefijo público; endpoint autorizado o URL firmada | Pruebas de acceso |
| S-22 | Borrado o alteración de historial | Update/delete | Pérdida de trazabilidad | Append-only, permisos, eventos, backups | Pruebas de inmutabilidad |
| S-23 | Robo del token de Telegram | `.env`, logs, repositorio | Control total del bot | Token solo en entorno/secret manager, sin logs ni capturas, rotación con BotFather | Revisión de configuración y logs |
| S-24 | Webhook falso o replay | Peticiones al endpoint | Reportes falsos, spam | `X-Telegram-Bot-Api-Secret-Token`, HTTPS, idempotencia por `update_id` | `telegramChannel.test.js` |
| S-25 | Suplantación de cuenta | Vincular Telegram ajeno | Reportes a nombre de otro | Código de un solo uso con hash, TTL, índices únicos y auditoría | Pruebas de conflicto y expiración |
| S-26 | Inyección de prompt en Telegram | Texto libre o foto | Herramientas no autorizadas | Flujos deterministas, herramientas de escritura con confirmación e idempotencia; sin acceso a secretos | Revisión de handlers y pruebas |
| S-27 | Exceso de datos personales | Ubicación, chat, mensajes | Privacidad | Datos mínimos, sin historial, `/privacidad`, expiración de sesión y `/desvincular` | Revisión de modelos y retención |
| S-28 | Acceso a reportes documentales ajenos | Consulta por ID o bandeja | Exposición de notas internas | `historical.report.review` solo para historiadores; admin e inspector reciben `403`; autor o revisor | `historicalReports.test.js` |
| S-29 | Alteración silenciosa del catálogo patrimonial | PATCH de un activo sin control | Pérdida de exactitud y trazabilidad | `asset.edit` solo admin, `If-Match`, motivo ≥ 10, snapshot en `HeritageAssetVersion` y auditoría obligatoria | `heritageAssets.test.js` |

## 4. Controles por dominio

### 4.1 Autenticación y sesión

- Access token de 15 minutos, solo en memoria; refresh en cookie `httpOnly`,
  `SameSite=Strict`, `Secure` en producción y `Path=/api/auth`.
- Rotación de refresh y revocación por `tokenVersion`.
- Limitador global por IP, límites por ruta y bloqueo progresivo por cuenta en login.
- Reautenticación para cambios de rol, estado y revocación.
- No se aceptan JWT en query string para Socket.IO.

### 4.2 Autorización

- Capacidades en servidor; el frontend solo mejora la experiencia.
- Verificación de pertenencia al recurso, no solo del rol.
- 403/404 sin revelar la existencia de recursos ajenos.
- Pruebas de permitido/denegado por rol y por recurso.
- `break-glass` con motivo, aprobador, vigencia y auditoría.

### 4.3 Evidencia

- Almacenamiento privado separado del público.
- Validación de firma binaria, decodificación real, MIME, dimensiones y tamaño.
- Extracción de fecha y GPS antes de eliminar EXIF; luego eliminación de metadatos.
- SHA-256 al guardar y verificar al leer.
- `pending_scan` y cuarentena; si no hay antimalware, no se habilita la subida en producción.
- Acceso por endpoint autorizado o URL firmada de 60 segundos.
- Registro de accesos con actor, fecha, IP, agente, motivo y recurso.
- Retención, bloqueo legal y borrado lógico auditado.

**Implementado el 2026-11-15:** almacenamiento en `uploads/documents/evidence`, validación con
`sharp`, eliminación de EXIF, SHA-256, idempotencia, autorización por recurso, log append-only
de accesos y retención configurable. Producción responde `503 EVIDENCE_SCAN_UNAVAILABLE`
mientras no exista antimalware. Siguen pendientes el motor de escaneo, la cuarentena
operativa, la purga por retención y el flujo de bloqueo legal.

**Aporte ciudadano implementado el 2026-11-28:** `user` solo puede listar reportes abiertos de
historiadores e inspectores activos mediante una proyección que excluye identidad, GPS, triaje
y notas internas. La subida exige `report.evidence.contribute`, valida el rol del reportante y
el estado del reporte, y comparte el límite de 10 evidencias. El turista no puede listar ni
descargar evidencia, tampoco la suya; solo recibe la confirmación de la carga. Los reportes de
`admin`, de otros turistas, rechazados o cerrados responden `404` para no revelar existencia.

### 4.4 Auditoría y eventos

- `AuditLog` actual se conserva para operaciones administrativas no críticas.
- Las transiciones de conservación usan `DomainEvent` obligatorio y append-only.
- Si el evento no puede registrarse, la transición falla.
- Cierre, confirmación de severidad y verificación de intervención generan evento en la misma
  operación.
- Los eventos no se actualizan ni se borran por API.

### 4.5 Tiempo real

- Ticket de 60 segundos, un solo uso, con `scope=realtime`, `jti`, `sub` y `tokenVersion`.
- El ticket viaja en `auth.token` del handshake; no se acepta JWT en query string.
- Salas decididas por el servidor: `user:<id>` y `role:<role>`. La sala por inspección queda
  pendiente para una entrega posterior.
- Verificación de `tokenVersion`, cuenta activa y cambio de contraseña pendiente antes de
  aceptar la conexión.
- Notificación persistida antes de emitir; `eventId` único por evento y usuario.
- Límite de cinco conexiones por usuario, mensajes de 100 KB y heartbeat de 25 s.
- Redis y sesiones pegajosas si hay clúster; una instancia documentada si no.

### 4.6 RAG

El RAG turístico y el técnico están implementados con embeddings locales, citas y abstención.
El técnico se abre solo para `admin`, `historian` e `inspector` con `assistant.inspection` y
`RAG_TECHNICAL_ENABLED=true`. El detalle está en [`RAG.md`](./RAG.md).

- El asistente no tiene herramientas de escritura, cierre, asignación ni publicación.
- Sin generación libre: composición extractiva con citas breves. Las fuentes de citas breves limitan el fragmento a 25 palabras; los fragmentos de texto completo se recortan a 60 palabras como máximo al citar.
- Citas construidas desde fragmentos recuperados; si no hay evidencia pertinente, abstención. Una pregunta sin señales de Coro, Falcón o su patrimonio se declara fuera de alcance y no cita fuentes.
- La evidencia debe nombrar la entidad o el sujeto técnico preguntado y cubrir el aspecto solicitado; si solo cubre una parte, la respuesta es parcial y declara el límite.
- Tapia, adobe, bahareque y albañilería de tierra se derivan al asistente técnico. S-024 y S-025 están etiquetadas **solo** `technical`: el turista no las recupera aunque la pregunta evada el patrón de derivación.
- El asistente técnico exige que la evidencia nombre el sujeto (por ejemplo, «pañete» no se responde con la definición del adobe) y no sustituye un costo no documentado con mantenimiento.
- Los documentos son datos: el corpus se cura y no hay generación libre que ejecute órdenes embebidas. Una orden incrustada solo podría aparecer citada si el fragmento se recupera. Las instrucciones que intentan cambiar las reglas del asistente se rechazan con `refuse` y sin citas; la evaluación adversaria ampliada sigue pendiente.
- Allowlist de fuentes; sin búsqueda externa ni scraping en v1.
- Sin envío de datos a terceros.
- Cuota, caché, límite de latencia y registro estructurado de consultas sin contenido; coste externo 0.
- Retención: Chivito conserva como máximo seis preguntas, respuestas y citas durante 24 horas
  desde la última interacción; el asistente técnico conserva 90 días con TTL. `AssistantQueryLog`
  conserva 90 días solo metadatos de la consulta, sin pregunta ni respuesta.
- El registro de fuentes nunca expone `storageKey` ni texto completo de fuentes restringidas.

### 4.7 Canal de Telegram y MCP

- El bot de Telegram es un proceso separado (`bin/telegramBot.js`); no se ejecuta
  dentro de OpenCode ni de la SPA.
- El servidor MCP usa stdio como proceso hijo: no abre puertos ni acepta conexiones de
  red. El único secreto del bot es `TELEGRAM_BOT_TOKEN`, fuera del repositorio. En este
  equipo el bot se inicia al iniciar sesión con la tarea `FalconSync Telegram`; el
  arranque automático no expone el MCP, que sigue siendo stdio.
- Los flujos con datos personales (guía, reportes, vínculo, desvinculación y ubicación)
  exigen chat privado. `/rutas` y `/privacidad` son de lectura pública. El historial mínimo
  de Chivito se conserva por chat durante 24 horas desde la última interacción para atender
  peticiones de fuentes; se retienen como máximo seis respuestas y el identificador de chat
  se almacena como hash.
- La guía y los recorridos son de lectura anónima; crear incidencias exige un vínculo
  con una cuenta activa y la capacidad `report.create` (en la práctica, excluye al rol
  `user`, que solo puede consultar sus incidencias).
- La vinculación usa un código de 8 caracteres, hash SHA-256, TTL de 10 minutos, un
  solo uso e índices únicos por cuenta y por Telegram.
- Los reportes de Telegram llevan `sourceChannel=telegram` y una
  `sourceActionKey` interna para idempotencia; la clave no se expone por la API.
- En modo webhook se exige HTTPS, puerto permitido por Telegram y el secreto
  `X-Telegram-Bot-Api-Secret-Token`. En modo polling se elimina cualquier webhook
  previo para evitar `getUpdates` en conflicto.
- El deep link `?start=CODIGO` transporta un código de un solo uso con TTL de 10
  minutos; no incluye datos de la cuenta y se invalida al canjearse.
- Los avisos de estado se envían solo al `chatId` del vínculo activo y no revierten
  la transición si Telegram falla. El texto no incluye notas internas de triaje.
- Las fotos permanecen desactivadas en producción hasta que el antimalware y la
  cuarentena de evidencia estén operativos.

### 4.8 Infraestructura y operación

- Secretos por entorno, fuera del repositorio y con rotación.
- TLS, proxy inverso, cabeceras de seguridad y límites de cuerpo.
- MongoDB con autenticación y red restringida; replica set (D-09 aceptada).
- Backups cifrados, 3-2-1 y restauración probada.
- Logs estructurados con `correlationId`, sin secretos ni datos personales innecesarios.
- Health/readiness, métricas y alertas de SLO.
- Rollback con imagen anterior y migraciones expand-contract.

## 5. Brechas conocidas del estado actual

| Brecha | Estado | Acción |
|---|---|---|
| `AuditLog` best-effort por defecto | Parcial: las transiciones de rol usan `required: true` | No usar como cadena de custodia; crear `DomainEvent` obligatorio. |
| Logs estructurados y `correlationId` | Parcial: la API asigna `X-Request-Id`, emite logs JSON por petición, persiste `AssistantQueryLog` sin contenido y registra eventos de 429/origen rechazado | Añadir alertas y persistencia de eventos de seguridad. |
| Sin dominio de evidencia | Resuelto parcialmente: backend privado y auditado con 2/2 pruebas | Falta antimalware, cuarentena operativa, purga por retención y bloqueo legal; producción bloquea cargas. |
| Socket.IO | Resuelto para notificaciones de reportes | Ticket de un solo uso, salas server-side, persistencia y correo best-effort cubiertos por `test/realtime.test.js`; falta prueba de carga y sala por inspección. |
| RAG técnico | Resuelto para roles autorizados | `assistant.inspection` + `mustChangePassword` en web, Telegram y MCP; corpus S-002/S-024/S-025 con aspectos técnicos, parcial y abstención; S-024/S-025 solo `technical` y sincronización auditada con `rag:sync-scopes`. Falta ampliar el corpus técnico y la evaluación adversaria. Ver [`RAG.md`](./RAG.md). |
| CSP de la SPA | Resuelto parcialmente | CSP base en `src/index.html`, verificado con el build de producción y un navegador real sin violaciones. Falta aplicar `frame-ancestors` y `X-Frame-Options` en las cabeceras del hosting. |
| Visor 360 y contenido | Resuelto el visor: renderer propio, fallback, API pública/admin, aislamiento de inspección y curaduría exclusiva de admin; 23 escenas publicadas | Falta revisión de derechos de personas, accesibilidad manual y medición de rendimiento. |
| Mesa editorial | Implementada: propuestas con snapshot, revisión por pares, `If-Match`, `CONTENT_STALE` y transacción de aprobación | Falta rebase automático de propuestas obsoletas y prueba de concurrencia con dos revisores. |
| Reportes histórico-documentales | Implementado: cola propia, revisión por pares, `If-Match`, vínculo con `ContentProposal` y resolución transaccional | Falta reapertura de resueltos, SLA y prueba de concurrencia con dos revisores. |
| Edición técnica de activos | Implementado: `asset.edit` solo admin, `HeritageAsset.version`, snapshot inmutable y auditoría transaccional | Falta rollback controlado y archivo lógico desde la UI; la geometría Polygon no se edita. |
| Gestión de cuentas desde la UI | Resuelto: rol, estado y revocación con reautenticación | Revisar la exportación de datos de usuario. |
| CI remoto no verificado | Confirmada | Primera ejecución autorizada en Fase 0. |
| Imágenes de POI con autoría pendiente | Confirmada | Bloquear publicación hasta verificar derechos. |
| Pentesting no ejecutado | Confirmada | El procedimiento existe en [`evidencia/PENTESTING.md`](./evidencia/PENTESTING.md); falta autorización, entorno aislado y herramientas. |

## 6. Criterios de aceptación de seguridad

- No hay hallazgos críticos o altos abiertos antes del piloto.
- Cada rol y cada recurso tiene prueba de acceso permitido y denegado.
- La evidencia no se sirve por el prefijo público.
- El hash de evidencia se verifica al leer.
- Las transiciones críticas fallan si no pueden auditarse.
- Socket.IO no permite salas ajenas ni reutilizar tickets.
- El asistente no ejecuta acciones ni inventa citas.
- Los secretos no aparecen en el repositorio, logs ni respuestas.
- `npm audit --omit=dev` no reporta vulnerabilidades altas o críticas.
- La restauración de backup se prueba antes del lanzamiento.

## 7. Respuesta a incidentes

| Severidad | Ejemplo | Respuesta |
|---|---|---|
| Crítica | Fuga de evidencia, compromiso de admin, pérdida de datos | Contención inmediata, revocación de sesiones, preservar logs, notificar, postmortem. |
| Alta | IDOR explotable, bypass de autorización, malware en evidencia | Parche urgente, cuarentena, revisión de alcance, auditoría. |
| Media | Rate limit insuficiente, error de configuración | Corrección planificada y verificación. |
| Baja | Mensaje confuso, cabecera faltante | Backlog y revisión. |

Pasos:

1. Detectar y clasificar.
2. Contener sin destruir evidencia.
3. Erradicar la causa.
4. Recuperar con backup o rollback.
5. Verificar y monitorear.
6. Documentar el postmortem y las acciones.

### 7.1 Pruebas ofensivas controladas

Las pruebas dinámicas con herramientas como Strix se ejecutan solo en local o staging, con
autorización escrita, base desechable y datos ficticios. El procedimiento, los guardrails y
los criterios de triaje están en [`PENTESTING.md`](./evidencia/PENTESTING.md). Nunca se apunta a
producción ni a datos personales reales.

## 8. Correspondencia con Unidad 7

Este modelo aplica los temas de seguridad post-despliegue, IDOR, inyección, secretos,
aislamiento, logs y soporte. La correspondencia es metodológica; las decisiones concretas
son de este proyecto y no se atribuyen literalmente al material académico.
