# Operación, SLO y recuperación — FALCONSYNC

| Campo | Valor |
|---|---|
| Versión | 1.2 |
| Fecha | 2026-12-04 |
| Estado | Línea base operativa; hosting, dominio y topología pendientes. Nginx, PM2, despliegue y entorno están incluidos en `infra/`, pero no validados en el servidor |
| Documentos relacionados | [`REQUISITOS.md`](./REQUISITOS.md), [`SEGURIDAD.md`](./SEGURIDAD.md), [`ARQUITECTURA.md`](./ARQUITECTURA.md), [`infra/`](./infra/) |

> Los valores son objetivos propuestos para congelar en Fase 0. No son resultados medidos ni
> compromisos contractuales hasta que exista un entorno de staging y una medición reproducible.

## 1. Servicios y criticidad

| Servicio | Criticidad | Usuarios |
|---|---|---|
| Catálogo público, mapa y fichas | Alta | Visitantes |
| Autenticación y perfil | Alta | Usuarios |
| Reporte e inspección | Crítica | Usuarios, inspectores |
| Evidencia | Crítica | Inspectores, auditores |
| Notificaciones en tiempo real (Socket.IO) | Alta | Usuarios, inspectores |
| Asistentes RAG | Media | Turistas, inspectores |
| Bot de Telegram y MCP | Media | Turistas y usuarios vinculados |
| Visita 360° | Media | Turistas |
| Administración de cuentas | Alta | Administradores |

## 2. SLO

| ID | Métrica | Objetivo | Ventana | Método |
|---|---|---|---|---|
| SLO-01 | Disponibilidad pública | 99.5 % | Mensual, excluyendo mantenimiento planificado | Comprobación sintética cada minuto desde dos regiones |
| SLO-02 | Disponibilidad interna de inspección | 99.0 % | Mensual, en horario de campo | Igual, con ventana declarada |
| SLO-03 | Latencia de API pública | p95 ≤ 800 ms | Mensual | Medición en staging y producción |
| SLO-04 | Flujo de reporte | p95 ≤ 45 s con foto en 4G | Por muestra | Inicio: toque “Reportar” con sesión iniciada; fin: confirmación 201 |
| SLO-05 | GPS (solo canales que lo capturen) | 90 % de lecturas con precisión reportada ≤ 10 m | Por muestra | Muestra de dispositivos y condiciones; la web no captura GPS |
| SLO-06 | RAG recuperación | p95 ≤ 2 s | Por muestra | Medición separada de recuperación |
| SLO-07 | RAG respuesta completa | p95 ≤ 8 s para respuestas de hasta 5 frases | Por muestra | Extremo a extremo |
| SLO-08 | Socket.IO entrega | p95 ≤ 2 s desde el evento persistido hasta el `ack` | Mensual | Prueba de carga y telemetría |
| SLO-09 | Accesibilidad | WCAG 2.2 AA | Por release | Automatizado + revisión manual |
| SLO-10 | Seguridad | Sin hallazgos críticos o altos abiertos | Por release | Auditoría y pruebas |

### 2.1 Definiciones de cálculo

- **Disponibilidad:** `checks_exitosos / checks_totales` en la ventana, excluyendo
  mantenimiento anunciado con al menos 48 horas de antelación.
- **Latencia:** percentil 95 de la muestra; se reporta p50 y p95. No se usa el promedio para
  ocultar la cola.
- **Flujo de reporte:** desde el toque en “Reportar” con sesión iniciada hasta recibir 201;
  incluye selección del destino, adjuntos y envío. No incluye registro previo ni GPS: la web
  reporta sobre un POI o activo.
- **GPS:** solo aplica a canales que capturen ubicación (Telegram heredado o móvil futuro); se
  registra `accuracyMeters` si existe y una lectura > 10 m se marca. La web no captura GPS.
- **RAG:** se mide recuperación y respuesta completa por separado. Se declara versión del corpus, hardware, red, top-k, caché y fecha.
- **Socket.IO:** desde la persistencia de la notificación hasta el `ack` del cliente; incluye
  reconexión y recuperación por cursor. La entrega actual no exige `ack` explícito del cliente;
  la métrica se medirá cuando se añada telemetría.

## 3. RPO, RTO y continuidad

| ID | Métrica | Objetivo | Nota |
|---|---|---|---|
| RPO-01 | Base de datos | 1 h | Si el proveedor solo permite backup diario, se declara 24 h y se compensa con versionado. |
| RPO-02 | Evidencia y archivos | 1 h | Versionado de objetos o copia incremental. |
| RTO-01 | Servicio completo | 4 h | Incluye base, archivos, API y frontend. |
| RTO-02 | Servicio de solo lectura | 2 h | Catálogo público mientras se restaura la escritura. |
| MTTR-01 | Incidente crítico | 4 h | Desde la detección hasta la recuperación. |

Backups:

- Regla 3-2-1: tres copias, dos medios, una fuera del sitio.
- Cifrado en reposo y en tránsito.
- Restauración probada antes del lanzamiento y después de cada cambio de esquema.
- Registro de la última copia verificada y de su checksum.
- Prueba de restauración con acta: fecha, responsable, duración, resultado y diferencias.

## 4. Entornos

| Entorno | Propósito | Datos | Acceso |
|---|---|---|---|
| Local | Desarrollo | Sintéticos o locales | Desarrollador |
| Test | Pruebas automatizadas | Sintéticos | CI |
| Staging | Validación y piloto | Sintéticos o anonimizados | Equipo autorizado |
| Producción | Servicio real | Reales | Operación y soporte con mínimo privilegio |

Reglas:

- Secretos separados por entorno; nunca se reutilizan.
- Staging no usa datos personales reales sin anonimización.
- Producción no se usa para pruebas manuales destructivas.
- El despliegue a producción requiere aprobación explícita.

### 4.1 Bases locales del asistente (réplica local 27018)

| Base | Uso | Ciclo de vida |
|---|---|---|
| `falconsync` | Desarrollo: asistente, POI, activos y usuarios | Persistente. Se reconstruye con `npm --prefix projects/backend run seed` (25 POI publicados + 1 borrador fuera de catálogo y su `patrimonialStatus`), `npm --prefix projects/backend run seed:assets` (10 activos), los usuarios (copia local o `create-admin` con las variables del `.env`) y `npm run rag:ingest -- --apply --manifest <archivo> --actor-id <admin>` por manifiesto, cerrando con `--verify`. Si solo cambian los ámbitos del asistente de un manifiesto ya ingerido, `npm run rag:sync-scopes -- --apply --manifest=S-024,S-025 --actor-id=<admin>` alinea `assistantScopes` y audita `source.scopes.updated`. |
| `falconsync_rag_eval` | Evaluación de los conjuntos dorados (v2 a v8) | Desechable: `node scripts/evaluateRagCorpus.js` la limpia e ingiere al inicio; solo se auto-limpia si el nombre empieza por `falconsync_rag_eval`. |
| `falconsync_*_test` | Suites de pruebas | Creadas por las pruebas; no se borran ni se reutilizan. |

**Regla:** la aplicación en desarrollo y todas las suites apuntan al replica set de `27018`
(`MONGODB_URI=mongodb://127.0.0.1:27018/falconsync?replicaSet=falconsyncTest`). `27017`
pertenece al servicio de Windows `MongoDB`, ajeno a FalconSync, y no se usa para la app ni
para las pruebas. Desde el 2026-12-06 está detenido y en inicio manual; sus datos no se
borraron. La instancia local de uso se levanta con `npm start` (sin watcher); `npm run dev`
vigila solo el código fuente y no reinicia la API por cambios en `node_modules`, `uploads`
o `logs`. La guía exige corpus elegible en esa misma base:
`RAG_TOURIST_ENABLED=true` sin corpus deja `tourist.available=false` y la interfaz muestra
«Chivito en preparación».

El replica set de un nodo en `127.0.0.1:27018` (`replicaSet=falconsyncTest`) es obligatorio
para conservación, evidencia, guía RAG y E2E (ver `memory/error_solutions.md`). El `dbpath`
estable es `%LOCALAPPDATA%\FalconSync\mongo-data` y desde el 2026-12-07 el arranque es el
servicio de Windows `FalconSyncMongoDB` (Automático, `LocalSystem`), sin consola, con
configuración en `%LOCALAPPDATA%\FalconSync\mongod-27018.cfg`. El acceso directo anterior
quedó fuera de Inicio y respaldado en
`%LOCALAPPDATA%\FalconSync\backups\2026-12-07-pre-servicio\`. Iniciar o detener el servicio
requiere elevación. Si el directorio de datos se pierde, la
recuperación verificada el 2026-12-06 fue: iniciar `mongod --replSet falconsyncTest` en ese
`dbpath`, `rs.initiate()`, restaurar el respaldo `falconsync-27018-old-full.archive.gz`
(incluye usuarios, POI, panoramas, activos y corpus), ejecutar
`npm --prefix projects/backend run seed`, y revisar los manifiestos de
[`anexos/FUENTES-RAG.md`](./anexos/FUENTES-RAG.md) §9.2, cerrando con `--verify`. La base
local quedó con 26 POI, 23 panoramas, 10 activos, 21 fuentes y 594 fragmentos, etiqueta
`2026-11-30.3`. El detalle del corpus y sus niveles está en [`RAG.md`](./RAG.md).

`seed:verify` reconoce como ajuste documentado las coordenadas conservadas en Médanos de Coro
(1613 m del seed) y Casa Museo Locos de la Vela (101 m), porque difieren del punto del seed y
siguen pendientes de contraste con trabajo de campo. Cualquier otra desviación de más de 25 m
continúa siendo una advertencia y el comando termina con código 1. Las suites de prueba usan su
propio seed limpio y pasan sin desviaciones.

### 4.2 Topología de MongoDB por entorno

| Entorno | Topología | Regla |
|---|---|---|
| Local | Un único replica set de un nodo en `27018` como servicio de Windows `FalconSyncMongoDB`; `27017` no se usa para FalconSync (servicio detenido y en inicio manual desde el 2026-12-06) | La app y todas las suites usan una sola URI, la del replica set. |
| CI | Un `mongod` con `--replSet falconsyncTest` publicado en `27017` y `27018` | Son dos puertos del mismo proceso, no dos bases. |
| Staging / Producción | Un cluster (Atlas o replica set de 3 nodos) con TLS y autenticación | Una URI y una base `db_prj14_falconsync` (solicitada; el catálogo aún dice `db_prj14_coro360`); sin dos instancias independientes ni `127.0.0.1`. |

No se despliegan dos MongoDB independientes con datos de la misma aplicación. Las bases de
prueba y evaluación viven en el mismo cluster (o en clusters separados por entorno), no en
un segundo standalone con datos partidos.

## 5. Observabilidad

| Señal | Herramienta | Uso |
|---|---|---|
| Health/readiness | `/api/health`, endpoint de readiness | Detectar caída o dependencia no disponible. |
| Logs estructurados | JSON con `correlationId`, nivel y contexto | Diagnóstico sin secretos. |
| Métricas | Latencia, errores, saturación, colas, Socket.IO, RAG | SLO y capacidad. |
| Trazas | Petición API → recuperación → composición | Cuellos de botella. |
| Alertas | Disponibilidad, errores 5xx, latencia, backup, cola | Respuesta oportuna. |

### 5.1 Salud y degradación controlada

`GET /api/health` responde `200` con `status: "ok"` y `database: "connected"` cuando la API
puede operar. Si MongoDB no está disponible responde `503` con `status: "degraded"`,
`database: "disconnected"` y `Retry-After: 5`. Es una sonda de **readiness**: sirve para
retirar la instancia del balanceo, no para reiniciar el proceso.

- La API arranca aunque MongoDB esté caída: escucha en el puerto configurado y reintenta la
  conexión con retroceso de 2 s a 30 s.
- Si MongoDB cae después de arrancar, Mongoose reconecta solo. Mientras tanto, el guard de
  `/api` responde `503 DATABASE_UNAVAILABLE` en milisegundos, antes de que una consulta llegue
  al driver.
- Las rutas estáticas de `/api/uploads` y `/api/health` siguen disponibles sin base.
- `node --watch` no reinicia un proceso que terminó; para operación continua se usa PM2, que
  tiene `autorestart`.

Reglas:

- No registrar tokens, contraseñas, cookies, evidencia ni datos personales innecesarios.
- `correlationId` se propaga desde el cliente o se genera en la API. La API responde con
  `X-Request-Id`, emite una línea JSON por petición, persiste `AssistantQueryLog` con
  metadatos de la consulta sin pregunta ni respuesta y registra eventos de 429 u origen
  rechazado. Faltan alertas y persistencia de esos eventos de seguridad.
- Las alertas tienen dueño, umbral, severidad y runbook.
- El panel de SLO muestra la ventana y la exclusión de mantenimiento.

## 6. Despliegue

1. Build reproducible y pruebas verdes.
2. Migraciones expand-contract; nunca `down` destructivo.
3. Backup y verificación previa.
4. Despliegue a staging y smoke tests.
5. Aprobación explícita.
6. Despliegue a producción con ventana y responsable.
7. Verificación de health, errores y SLO.
8. Registro de versión, cambios y rollback disponible.

La configuración de despliegue está en [`infra/nginx/falconsync.conf`](./infra/nginx/falconsync.conf),
[`infra/pm2/ecosystem.config.cjs`](./infra/pm2/ecosystem.config.cjs),
[`infra/deploy/deploy.sh`](./infra/deploy/deploy.sh) e
[`infra/env/production.env.example`](./infra/env/production.env.example). No se declara
desplegada hasta ejecutar `nginx -t`, `pm2 startOrReload` y un smoke test en el servidor.

### 6.1 Migración previa de índices únicos de conservación

`Report.inspectionId` e `Inspection.reportId` tienen índice único sparse. Un documento con el
campo presente y valor `null` sí entra al índice; dos `null` explícitos impiden crearlo con
`E11000`. Antes de desplegar sobre datos heredados:

1. Backup verificado y ventana autorizada.
2. Dry-run en staging o sobre una copia. `$type: 'null'` distingue el `null` explícito del
   campo ausente:

   ```js
   db.reports.countDocuments({ inspectionId: { $type: 'null' } })
   db.inspections.countDocuments({ reportId: { $type: 'null' } })
   db.reports.countDocuments({ state: 'converted', inspectionId: null })
   ```

   Un reporte `converted` sin vínculo es una inconsistencia real: no se corrige con `$unset`;
   se investiga y reconcilia antes de continuar.
3. Limpiar solo los nulos explícitos sin vínculo real:

   ```js
   db.reports.updateMany(
     { inspectionId: { $type: 'null' } },
     { $unset: { inspectionId: '' } },
   )
   db.inspections.updateMany(
     { reportId: { $type: 'null' } },
     { $unset: { reportId: '' } },
   )
   ```

4. Revisar `db.reports.getIndexes()` y `db.inspections.getIndexes()`; arrancar la API para que
   Mongoose cree los índices y confirmar que no hay error de duplicado.
5. Verificar que los conteos del paso 2 son cero y repetir una conversión de prueba.

Esta migración **no se ejecutó** en esta sesión: no hay datos heredados verificados ni
autorización de despliegue. La API serializa ambos campos como `null` sin escribirlos en el
documento.

Rollback:

- Imagen anterior y configuración anterior.
- Migraciones compatibles hacia atrás.
- Feature flags para desactivar RAG, 360 o Socket.IO sin revertir todo.
- Si el esquema cambió de forma incompatible, restaurar backup y documentar.

## 7. Runbook mínimo

### 7.1 API no responde

1. Verificar health y logs.
2. Confirmar MongoDB y almacenamiento.
3. Revisar saturación, errores 5xx y último despliegue.
4. Reiniciar solo si el procedimiento lo autoriza.
5. Si persiste, rollback.
6. Registrar incidente y postmortem.

### 7.2 Socket.IO no entrega

1. Verificar ticket y handshake (`POST /api/realtime/ticket`, `auth.token`).
2. Revisar conexiones, salas `user:<id>` y el límite de cinco por usuario.
3. Confirmar que las notificaciones se persisten en `notifications`.
4. Probar reconexión: el cliente pide un ticket nuevo y consulta el cursor.
5. Si hay clúster, revisar Redis y sesiones pegajosas; la instancia actual es única.
6. Si no se recupera, el aviso in-app y el correo ya persistidos siguen siendo la fuente de
   verdad; la API puede reconstruir el estado.

### 7.3 Evidencia inaccesible

1. Confirmar autorización y pertenencia.
2. Verificar hash y estado `available`.
3. Revisar almacenamiento privado y logs de acceso.
4. No exponer la evidencia para “probar” que existe.
5. Escalar a seguridad si hay indicio de fuga.

### 7.4 RAG con latencia o errores

1. Verificar el estado del corpus y la versión activa.
2. Revisar recuperación, top-k y filtros.
3. Activar caché o degradar a abstención.
4. Reconstruir el índice si está corrupto o desactualizado.
5. Registrar latencia y motivo de abstención.
6. Antes de dar por cerrado un cambio de recuperación, ejecutar `npm run rag:evaluate -- --dataset corpus/evaluation/rag-golden-v8.json --report corpus/evaluation/rag-golden-v8-report.json` sobre `falconsync_rag_eval`; la v8 cubre turismo, small talk, derivación técnica, asistente técnico, aspectos, parciales y abstención por costo. Si solo cambian los ámbitos de fuentes ya ingeridas, `npm run rag:sync-scopes -- --apply --manifest=S-024,S-025 --actor-id=<admin>` los alinea con auditoría. Para regresión aislada de código se puede usar el v2 con `--sources S-002,S-003,S-020,S-021,S-022`. El v3 se conserva congelado y sus dos fallos conocidos (p-20 y p-30) son expectativas obsoletas de falsos positivos léxicos, corregidas en v4. V4, v5, v6 y v7 se conservan congelados como referencia histórica. La meta es `unmetTargets` vacío.

### 7.5 Bot de Telegram o servidor MCP no responde

1. Confirmar `TELEGRAM_ENABLED=true`, que `TELEGRAM_BOT_TOKEN` está en el entorno y que
   `TELEGRAM_WEB_URL` apunta a la SPA pública (HTTPS en producción).
2. Revisar el log del proceso: `npm run telegram:start` (desde la raíz o desde
   `projects/backend`) debe mostrar `Bot @Falconsync_bot en modo polling`. El bot no se
   inicia con `npm run dev`: es un proceso aparte. En este equipo lo arranca al iniciar
   sesión la tarea programada `FalconSync Telegram` mediante
   `%LOCALAPPDATA%\FalconSync\start-telegram.vbs`, sin ventana y con protección contra
   duplicados; escribe en `projects/backend/logs/telegram-out.log` y
   `telegram-error.log`. Sin esa tarea, vive mientras su terminal siga abierta. Con PM2:
   `pm2 status`, `pm2 logs prj14-falconsync-telegram` y `logs/telegram-error.log`.
3. Si el error es `409 Conflict`, hay otra instancia en polling o un webhook activo.
   Ejecutar `npm run telegram:webhook:delete` y dejar una sola instancia.
4. Si falla la guía, probar primero la API y el corpus; el MCP reutiliza
   `queryAssistant` y responde `ASSISTANT_UNAVAILABLE` si el corpus no está listo.
5. Si falla la creación de incidencias, revisar que el usuario esté vinculado, que el
   POI siga publicado y que MongoDB sea replica set (el reporte usa transacciones).
6. Para desactivar el canal sin tumbar la API: detener el proceso del bot y poner
   `TELEGRAM_ENABLED=false`. No hace falta borrar el vínculo de las cuentas.
7. Para rotar el token: revocarlo en `@BotFather`, actualizar el entorno y reiniciar el
   bot. Las sesiones de reporte en memoria se pierden; los vínculos se conservan.
8. Si se usa webhook, verificar HTTPS, el secreto y
   `npm run telegram:webhook:set`; luego `npm run telegram:webhook:delete` para volver
   a polling.
9. Si no llegan los avisos de cambio de estado, revisar que el autor tenga un
   `ChannelLink` activo, que el reporte sea `sourceChannel=telegram` y que el log no
   muestre un fallo de `notifyReportState`. El aviso es best-effort: la transición de
   conservación ya quedó confirmada.

### 7.6 Restauración

1. Declarar incidente y ventana.
2. Aislar escritura si hay corrupción.
3. Restaurar base y archivos desde la última copia verificada.
4. Verificar checksums y consistencia.
5. Reabrir escritura con monitoreo.
6. Documentar RPO/RTO reales.

## 8. Capacidad y escalado

- Línea base: una instancia documentada.
- Si se usa clúster con Socket.IO: sesiones pegajosas y adaptador Redis. La instancia actual
  es única y no requiere adaptador.
- RAG se escala por cuota y caché, no solo por CPU.
- La carga se prueba en staging con datos sintéticos.
- La API aplica límites de subida, body, consultas y conexiones; el proxy debe replicar
  los límites por IP y conexiones cuando se despliegue.

## 9. Costes

| Concepto | Control |
|---|---|
| LLM/embeddings | Cuota, caché, top-k, límite de tokens y alerta de gasto. |
| Almacenamiento | Retención, compresión y borrado lógico. |
| Base de datos | Índices, backups y tamaño. |
| CDN/360 | Cacheo y formatos optimizados. |
| Observabilidad | Retención de logs y muestreo. |

## 10. Cabeceras de seguridad de la SPA

La API aplica `helmet()`, pero la SPA se sirve como estático y necesita sus propias
cabeceras en el hosting o proxy. Plantilla mínima:

```http
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(self), geolocation=(self), microphone=()
```

- `style-src 'unsafe-inline'` es necesario para los estilos de componentes de Angular y el
  esqueleto de arranque. No añadas `'unsafe-inline'` a `script-src`.
- `img-src https:` cubre las teselas del mapa y las imágenes externas previstas. Si se
  restringe a un proveedor, sustituye `https:` por su origen.
- `connect-src 'self'` funciona cuando la SPA y la API comparten origen (`apiUrl: '/api'`).
  Si se separan, añade el origen exacto de la API.
- En desarrollo, el servidor de Angular puede necesitar `'unsafe-eval'` y
  `ws://localhost:4200`; aplica la política estricta solo en producción.
- `frame-ancestors` y `X-Frame-Options` no pueden aplicarse con `<meta>`; deben ir en la
  respuesta HTTP del hosting.
- El build de producción desactiva `optimization.styles.inlineCritical` en `angular.json`
  para evitar el `onload` inline que Angular genera al cargar CSS. Si se vuelve a activar,
  el CSP bloqueará la hoja de estilos salvo que se añada `'unsafe-hashes'` y el hash del
  handler. La comprobación con navegador real debe repetirse después de cualquier cambio de
  build.

## 11. Decisiones pendientes

| ID | Decisión | Impacto |
|---|---|---|
| D-19 | Hosting, dominio, TLS y región. | Despliegue y latencia. |
| D-20 | Instancia única o clúster con Redis. | Socket.IO y escalado. |
| D-22 | Herramienta de monitoreo y alertas. | Observabilidad. |
| D-23 | Política de retención de evidencia y conversaciones. | Privacidad y almacenamiento. |

D-09 (replica set de un nodo) está aceptada desde el 2026-11-13 y es la topología local y de
CI. D-21 (proveedor RAG externo) fue retirada el 2026-11-17: v1 usa RAG local sin proveedor.

## 12. Configuración incluida en el repositorio

| Archivo | Uso | Validación |
|---|---|---|
| [`infra/nginx/falconsync.conf`](./infra/nginx/falconsync.conf) | Proxy inverso, TLS, estáticos y cabeceras. | `nginx -t` en el servidor. |
| [`infra/pm2/ecosystem.config.cjs`](./infra/pm2/ecosystem.config.cjs) | API y bot de Telegram. | `node -e "require(...)"` y `pm2 startOrReload` en el servidor. |
| [`infra/deploy/deploy.sh`](./infra/deploy/deploy.sh) | Actualización, build y recarga. | `bash -n infra/deploy/deploy.sh`. |
| [`infra/env/production.env.example`](./infra/env/production.env.example) | Variables de producción sin secretos. | Revisión manual; el `.env` real no se versiona. |

El dominio y la base todavía no están aprobados. Los archivos usan los valores solicitados y
dejan una nota de pendiente; no se declaran aplicados en producción.
