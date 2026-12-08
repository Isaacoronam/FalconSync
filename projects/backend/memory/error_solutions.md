# Errores y soluciones — Backend

Registro oficial: [`../../../memory/error_solutions.md`](../../../memory/error_solutions.md).
Cada entrada local tiene una línea en el índice global. No dupliques el texto completo allí.

## Chivito queda en preparación con el backend en el standalone 27017

- **Síntoma:** el sistema base funciona, pero `/api/assistant/status` devuelve
  `tourist.enabled=true` y `tourist.available=false`; la guía muestra «Chivito en
  preparación» y el compositor queda deshabilitado.
- **Causa confirmada:** el backend estaba conectado al standalone `27017`, cuya base
  `falconsync` tenía los POI y usuarios pero **0 `sourcedocuments` y 0 `sourcechunks`**.
  El replica set de `27018`, que sí tenía el corpus, no estaba levantado
  (`ECONNREFUSED`). `hasEligibleCorpus('tourist')` exige al menos un fragmento de una
  fuente `active` con `usagePolicy: final`; sin corpus devuelve `false` aunque la bandera
  esté encendida. La ingesta RAG usa transacciones, por lo que el standalone no sirve
  como base del asistente.
- **Solución aplicada (2026-11-28):**
  1. Iniciar el replica set documentado en `27018` con el `dbpath`
     `%LOCALAPPDATA%\Temp\opencode\mongo-rs-27018` y verificar `PRIMARY`.
  2. Apuntar `MONGODB_URI` a
     `mongodb://127.0.0.1:27018/falconsync?replicaSet=falconsyncTest`.
  3. Sincronizar la cuenta activa que existía en `27017` con distinto `_id`/hash y
     conservar el resto de usuarios; el `27018` conserva su admin.
  4. Fijar `RAG_CORPUS_VERSION=2026-11-25.1` y reiniciar backend y bot de Telegram.
- **Verificación:** `/api/assistant/status` devuelve `tourist.available=true`; la UI muestra
  «Chivito disponible · corpus 2026-11-25.1» y una consulta a la Catedral responde con
  citas. Backend 214/214, frontend 130/130, build correcto y E2E 50 aprobadas + 6 omitidas
  por diseño.
- **Nota:** `27017` sigue siendo el standalone de las pruebas que no usan transacciones;
  no debe ser la base de la app. El corpus local quedó en 14 fuentes/132 fragmentos;
  S-033 sigue pendiente porque el `27018` no tiene un historiador activo.

## Conservación y evidencia fallan sin replica set

- **Síntoma:** las suites `conservation.test.js` y `evidence.test.js`, y el E2E, fallan al
  conectar con `mongodb://127.0.0.1:27018/...?replicaSet=falconsyncTest`; el standalone de
  `127.0.0.1:27017` no permite transacciones.
- **Causa confirmada:** MongoDB standalone no admite transacciones multi-documento. Las
  suites de conservación, evidencia y el E2E usan transacciones y esperan un replica set.
- **Solución aplicada:** iniciar un replica set de un nodo en `127.0.0.1:27018`:

  ```powershell
  & 'C:\Program Files\MongoDB\Server\9.0\bin\mongod.exe' `
    --dbpath "$env:LOCALAPPDATA\Temp\opencode\mongo-rs-27018" `
    --port 27018 --bind_ip 127.0.0.1 --replSet falconsyncTest `
    --logpath "$env:LOCALAPPDATA\Temp\opencode\mongo-rs-27018.log" --logappend

  & 'C:\Users\nexxus\AppData\Local\Programs\mongosh\mongosh.exe' --port 27018 --quiet `
    --eval "try { rs.status().ok } catch (e) { rs.initiate({_id:'falconsyncTest',members:[{_id:0,host:'127.0.0.1:27018'}]}).ok }"
  ```

- **Verificación:** `mongosh --port 27018 --eval "db.hello().isWritablePrimary"` devuelve
  `true`; después, `npm run verify` completa backend, frontend, build y E2E. La prueba que
  evita la reaparición es la propia suite de conservación y evidencia en CI con replica set
  (ver `.github/workflows/ci.yml`).
- **Nota:** el standalone de `27017` sigue sirviendo para las suites que no usan
  transacciones, pero no para la verificación completa.

## La regresión v2 falla al evaluarla contra el corpus expandido

- **Síntoma:** `npm run rag:evaluate` con `rag-golden-v2.json` sobre el corpus completo (14
  fuentes) reporta 1 fallo (`oos-07`: «¿Qué ruta debo seguir para recorrer el casco histórico?»
  esperaba abstención y ahora responde) y `fallbackExact`/`suggestionsComplete` en 0.923.
- **Causa confirmada:** no es una regresión de código. El conjunto v2 se congeló con el corpus
  original de 5 fuentes; al expandirlo, S-028 aporta rutas y la pregunta pasa a tener evidencia
  (comportamiento correcto). El caso quedó ajustado en `rag-golden-v3.json` y documentado en sus
  notas.
- **Solución aplicada (2026-11-24):** la regresión de código se ejecuta con el corpus original:
  `node scripts/evaluateRagCorpus.js --dataset corpus/evaluation/rag-golden-v2.json --report
  corpus/evaluation/rag-golden-v2-report.json --sources S-002,S-003,S-020,S-021,S-022`.
  El comportamiento del corpus expandido se mide con `rag-golden-v3.json` (sin `--sources`).
- **Verificación:** v2 con `--sources` → 59/59, `unmetTargets` vacío (p95 41 ms); v3 → 125/125,
  `unmetTargets` vacío (p95 45 ms). Sin `--sources`, el fallo de `oos-07` es esperado y está
  documentado.
- **Nota:** `rag-golden-v2.json` no se modifica tras ejecutarlo; las expectativas nuevas viven
  en v3.

## La evaluación v3 baja a 123/125 al eliminar falsos positivos léxicos

- **Síntoma:** con el umbral léxico de POI en `0.6`, `rag-golden-v3.json` falla `p-20` y `p-30`
  aunque `unmetTargets` sigue vacío.
- **Causa confirmada:** ambas expectativas codificaban el comportamiento anterior:
  `p-20` esperaba una aclaración entre «Paseo Independencia» (0.5 por «paseo») e «Iglesia de San
  Francisco» (0.545 por «francisco»); `p-30` esperaba atribuir «un monumento» genérico a
  «Monumento de las Madres» (0.5 exacto por «monumento»). Son la misma clase de falso positivo
  que «ciudad de Coro» → «Ciudad Deportiva».
- **Solución aplicada (2026-11-25):** se mantiene el umbral `0.6` y «Coro» deja de contar como
  token distintivo del título. V3 queda congelado como referencia histórica; las expectativas
  corregidas y los casos nuevos viven en `rag-golden-v4.json`. `p-30` se abstiene por
  `OUT_OF_SCOPE` (reportar o denunciar daños es una gestión administrativa).
- **Verificación:** v4 → 134/134, `unmetTargets` vacío (p95 54 ms); v3 → 123/125 con solo
  `p-20`/`p-30` y `unmetTargets` vacío (p95 56 ms); v2 con `--sources` → 59/59 (p95 25 ms).

## El replica set de 27018 se pierde y la base de desarrollo queda vacía

- **Síntoma:** tras un reinicio del entorno, `mongod` en `27018` no responde
  (`ECONNREFUSED`) y, al recrearlo, la base `falconsync` queda sin usuarios, POI ni corpus:
  el asistente en desarrollo devuelve `503 ASSISTANT_UNAVAILABLE` y las suites de
  conservación, evidencia y E2E no conectan.
- **Causa confirmada:** el directorio de datos del replica set vive en
  `%LOCALAPPDATA%\Temp\opencode\mongo-rs-27018`; si desaparece, `mongod --replSet falconsyncTest`
  arranca sin configuración ni datos previos y las pruebas recrean solo sus propias bases
  `falconsync_*_test`.
- **Solución aplicada (2026-11-23):**
  1. Recrear el directorio e iniciar `mongod --port 27018 --bind_ip 127.0.0.1 --replSet falconsyncTest`;
     ejecutar `rs.initiate()` si hace falta y verificar `db.hello().isWritablePrimary`.
  2. Copiar los usuarios desde la base `falconsync` de `127.0.0.1:27017` (misma máquina; las
     credenciales nunca se imprimen ni se copian fuera de MongoDB).
  3. `npm --prefix projects/backend run seed` (24 POI: 23 publicados y Cataratas de Hueque
     en borrador).
  4. Ingerir S-002, S-003 y S-020 con `npm run rag:ingest -- --apply --manifest <archivo>
     --actor-id <admin>` y cerrar con `--verify` (3 fuentes, 26 fragmentos, sin problemas).
- **Verificación:** smoke del asistente en desarrollo: responde patrimonio con S-002/S-003,
  se abstiene en lugar no publicado, texto libre, precio sin fuente y año sin evidencia, con
  3 sugerencias; `npm run rag:evaluate` reporta `unmetTargets` vacío.
- **Nota:** el historiador con `_id` fijo `6aee4b03d9a54453e896062c` (declarado en
  `rightsVerifiedBy` de S-002, S-003 y S-020) debe existir en la base destino; el de 27017 ya
  lo tiene y se copió con el resto de usuarios.

## grammY no expone `ReplyKeyboardRemove` como export nombrado en ESM

- **Síntoma:** `node bin/telegramBot.js` falla al importar con
  `SyntaxError: Named export 'ReplyKeyboardRemove' not found` porque grammY se publica como
  CommonJS.
- **Causa confirmada:** el analizador de exports nombrados de Node no reconoce todas las
  propiedades del paquete CJS.
- **Solución aplicada (2026-11-25):** importar el paquete por defecto y desestructurar:
  `import grammy from 'grammy'; const { Bot, InlineKeyboard, Keyboard, ReplyKeyboardRemove } = grammy;`.
  Se aplicó en `handlers.js`, `bot.js`, `bin/telegramBot.js` y `scripts/telegramWebhook.js`.
- **Verificación:** el bot arrancó en polling como `@Falconsync_bot` y el E2E de `/perfil`
  generó el código de vinculación.

## El índice único sparse de `sourceActionKey` rechaza varios reportes web

- **Síntoma:** al crear dos reportes web sin idempotencia, el segundo responde
  `409 DUPLICATE_KEY`.
- **Causa confirmada:** Mongoose escribía `sourceActionKey: null` por el `default: null`. Un
  índice único sparse excluye documentos donde el campo no existe, pero no valores `null`
  explícitos; todos los reportes web colisionaban.
- **Solución aplicada (2026-11-25):** quitar el `default` y omitir el campo cuando no hay
  clave. Los reportes de Telegram siguen escribiendo una clave única
  `telegram:<externalId>:<idempotencyKey>`.
- **Verificación:** `test/conservation.test.js` vuelve a crear varios reportes y
  `test/telegramChannel.test.js` confirma que el reintento devuelve el mismo reporte.

## `/cerca` falla después de pedir la ubicación con «ReplyKeyboardRemove is not a constructor»

- **Síntoma:** el bot pide la ubicación, pero al compartirla responde
  «No pude buscar lugares cercanos. Inténtalo de nuevo.».
- **Causa confirmada:** `grammY` solo exporta `Keyboard` e `InlineKeyboard` en runtime;
  `ReplyKeyboardRemove` es un tipo de `@grammyjs/types`, no una clase. `new
  ReplyKeyboardRemove()` lanzaba `TypeError` después de calcular los lugares, ocultando
  el resultado correcto. El mismo fallo afectaba al paso de ubicación de `/reportar`.
- **Solución aplicada (2026-11-25):** usar el objeto `{ remove_keyboard: true }` en los
  cinco puntos que retiraban el teclado y eliminar el import inexistente.
- **Verificación:** prueba de `showNearby` con MCP falso y ejecución real contra el MCP
  y la base de desarrollo: devolvió cinco POI (Catedral a 3 m, Plaza Bolívar a 52 m,
  etc.) con `reply_markup.remove_keyboard=true`.

## El RAG mezclaba «ciudad de Coro» con «Ciudad Deportiva» y respondía rutas con fragmentos tangenciales

- **Síntoma:** «¿Qué es la ciudad?» incluía la ficha de Ciudad Deportiva; «¿Dónde estacionar?»
  respondía con la ruta desde Caracas y «¿Hay visitas nocturnas?» con Paraguaná. Las preguntas
  de tres partes se respondían en orden arbitrario y el horario de la Catedral contradecía el
  aviso «horarios no verificados».
- **Causa confirmada:** «ciudad» no era un token genérico de título; la vía semántica atribuía
  el POI. `splitSubQueries` solo producía dos partes y no separaba comas. El aviso de ruta se
  añadía solo con POI resuelto y no se comprobaba que la evidencia cubriera estacionamiento,
  transporte, distancia o visitas nocturnas. `composeAnswer` retiraba el aviso genérico solo
  con una cita histórica, no con una de estado actual.
- **Solución aplicada (2026-11-26):** «ciudad» y «Coro» son tokens genéricos; se exige un
  token distintivo para la vía semántica y se filtran fichas de POI en preguntas genéricas.
  Las compuestas se dividen en hasta tres partes y cada una resuelve su POI, evidencia e
  intención; las elípticas usan la selección completa. Las intenciones de acceso exigen
  evidencia del aspecto y se abstienen con mensajes específicos. Se añadió la guarda de
  sujeto de lugar no soportado («Casa del Tesoro»), el aviso de acceso registrado y los
  mensajes de precio. S-022 V3 corrige el mapa y añade la Ruta del Casco Histórico.
- **Verificación:** backend 187/187; evaluación v5 146/146, 0 fallos, `unmetTargets` vacío
  (`sourceHit` 0.92, `citationValidity` 1, p95 110 ms); consultas reales: «¿Qué es la ciudad?»
  ya no incluye Ciudad Deportiva y la triple responde Coro → Ciudad Deportiva → aviso de ruta
  a la Catedral.

## El bot de Telegram no inicia aunque `TELEGRAM_ENABLED=true`

- **Síntoma:** el bot no responde en Telegram y no aparece ningún proceso
  `telegramBot.js`; los logs solo conservan el último arranque correcto.
- **Causa confirmada:** el bot es un proceso independiente. En esta máquina no hay PM2
  instalado y `npm run dev` solo levanta la API. Además, `telegram:start` no existía en
  el `package.json` raíz, así que ejecutarlo desde allí fallaba con «Missing script». Al
  cerrar la terminal o reiniciar el equipo, el proceso se pierde.
- **Diagnóstico:** `getMe` respondió `@Falconsync_bot`, `getWebhookInfo` no tenía webhook
  y el MCP devolvió rutas y lugares cercanos; el fallo era de arranque, no del canal.
- **Solución aplicada (2026-11-27):** scripts `telegram:start`, `telegram:commands:set`,
  `telegram:webhook:set`, `telegram:webhook:delete` y `mcp:start` en el `package.json`
  raíz, que delegan en `projects/backend`; documentación de que `npm run dev` no inicia
  el bot y de que PM2 es opcional.
- **Verificación:** `npm run telegram:start` desde la raíz mostró
  `Bot @Falconsync_bot en modo polling`; el MCP respondió `listar_rutas` (1 ruta) y
  `buscar_lugar_cercano` (Catedral a 3 m, Plaza Bolívar a 52 m).

## El historial de conservación sin `eventId` provoca NG0955 en Angular 22

- **Síntoma:** la consola de la SPA mostraba `NG0955` con claves vacías al abrir el detalle
  de un reporte y de una inspección; los bucles `@for` recorrían el historial con
  `track event.eventId` y todos los eventos compartían la clave `""`.
- **Causa confirmada:** `getReport` y `getInspection` consultaban `DomainEvent` con un
  `select` que omitía `eventId`. El campo existe en MongoDB, pero la respuesta HTTP no lo
  incluía. El defecto era previo; Angular 22 lo hizo visible con la advertencia NG0955.
- **Solución aplicada (2026-12-04):** agregar `eventId` al `select` de ambos historiales y
  conservarlo también en `auditHistory` para el perfil de auditoría.
- **Verificación:** suite backend 227/227; E2E de conservación 3/3 sin NG0955; build y
  131 pruebas unitarias del frontend en verde.
- **Prevención:** las pruebas de conservación ahora exigen `history[0].eventId` en la
  respuesta del propietario, del inspector y del administrador.

## La suite de evidencia esperaba 403 y el nuevo permiso devuelve 404

- **Síntoma:** `test/evidence.test.js` falló con `404 !== 403` al listar la evidencia de
  un reporte ajeno como admin, después de añadir `report.evidence.attach`.
- **Causa confirmada:** el test esperaba el rechazo en la ruta por capacidad
  (`403 FORBIDDEN`); al conceder la capacidad de adjuntar al propio reporte, la ruta deja
  pasar y el servicio responde `404` para no revelar la existencia de un recurso ajeno.
- **Solución aplicada:** se actualizó la expectativa a `404` y se documentó que el admin
  solo lista evidencia de sus propios reportes.
- **Verificación:** `node --test --test-concurrency=1 test/evidence.test.js` → 3/3.
- **Prevención:** la regla de recurso (404 antes que 403) queda en `RBAC.md` y la prueba
  cubre el caso de admin.

## `structure.test.js` no reconocía el módulo `api/content`

- **Síntoma:** la suite de estructura falló con `content` como módulo no registrado en
  `api/`.
- **Causa confirmada:** `API_MODULES` es una lista estática que se usa como allowlist; el
  nuevo módulo no se añadió al crear `api/content/`.
- **Solución aplicada:** agregar `content` a `API_MODULES` y documentar el módulo en la
  decisión local y en `ARQUITECTURA.md`.
- **Verificación:** `node --test --test-concurrency=1 test/structure.test.js` → 5/5.
- **Prevención:** al crear un módulo en `api/`, actualizar `API_MODULES`, la memoria local y
  la documentación de arquitectura.

## La eliminación de cuenta fallaba con 429 al repetir la suite completa

- **Síntoma:** `accountDeletion.test.js` esperaba `401` al intentar entrar con una cuenta
  eliminada y recibía `429`; aislado pasaba, pero la suite completa fallaba de forma
  intermitente.
- **Causa confirmada:** `LoginAttempt` conserva el bloqueo progresivo por correo y la prueba
  no lo incluía en su limpieza `beforeEach`; los intentos fallidos se acumulaban entre
  corridas contra la misma base de pruebas.
- **Solución aplicada:** añadir `LoginAttempt` a `USER_COLLECTIONS` para borrar el estado
  efímero de throttle antes y después de cada prueba.
- **Verificación:** `node --test --test-concurrency=1 test/accountDeletion.test.js` → 4/4 y
  `npm run verify` → 237/237 en backend.
- **Prevención:** la limpieza de pruebas incluye el estado de seguridad efímero que no es
  contenido del usuario.

## Los fixtures de HeritageAsset sin locationId chocan con el índice único sparse

- **Síntoma:** la prueba nueva `heritageAssets.test.js` fallaba al crear dos activos con
  `E11000 duplicate key ... index: locationId_1 dup key: { locationId: null }`.
- **Causa confirmada:** el modelo `HeritageAsset` declara `locationId` con `default: null` y un
  índice único sparse. Los fixtures creaban varios activos sin un POI real, por lo que todos
  compartían `locationId: null` y el índice los rechazaba.
- **Solución aplicada:** el helper de fixtures asigna un `ObjectId` único a `locationId`; los
  activos de la prueba no necesitan un `Location` real porque no se valida la referencia.
- **Verificación:** `node --test --test-concurrency=1 test/heritageAssets.test.js` → 8/8.
- **Prevención:** todo fixture de `HeritageAsset` debe usar un `locationId` único o un POI real;
  el índice sparse protege la regla de un activo primario por POI.

## La base de desarrollo perdió los 360 y las coordenadas al cambiar el dbpath del replica set

- **Síntoma:** tras el reinicio del servidor, la app mostraba los POI con coordenadas del seed, sin las 23 visitas 360 publicadas y con Chivito en preparación.
- **Causa confirmada:** durante la validación se sustituyó el `dbpath` del replica set `27018` por uno nuevo porque el anterior parecía colgado; en realidad estaba recuperando. La base nueva se sembró con el seed (26 POI) y quedó sin panoramas, activos, usuarios ni corpus. No fue un cambio de código: `seedLocations.js` no modificó coordenadas ni imágenes.
- **Solución aplicada (2026-12-06):** se respaldaron las tres bases con `mongodump`, se restauró `falconsync` desde el `dbpath` anterior en el replica set de un nodo, se movió el `dbpath` estable a `%LOCALAPPDATA%\FalconSync\mongo-data`, se dejó arranque en el acceso directo `FalconSync MongoDB` y se actualizaron las suites para usar solo `27018`.
- **Verificación:** 26 POI, 23 panoramas publicados, 69 archivos de panorama, 10 activos, 21 fuentes y 594 fragmentos; `/api/panoramas` devuelve 23 y `/api/assistant/status` muestra `tourist.available=true`. `npm run verify` completo: 256/256 backend, 142/142 frontend, build correcto y 54 E2E aprobadas + 6 omitidas.
- **Prevención:** no sustituir un `dbpath` en recuperación sin esperar el estado PRIMARY; usar el `dbpath` estable y el arranque automático; conservar un `mongodump` verificado antes de tocar la topología. El servicio de Windows `27017` queda ajeno a FalconSync y no se usa en la app ni en las pruebas.
## La API parecía caerse al apagar MongoDB

- **Síntoma:** al cerrar MongoDB, la SPA dejaba de cargar y la API respondía 500 en todas las rutas con datos. Si la API se reiniciaba con MongoDB apagado, terminaba con `MongooseServerSelectionError` y no volvía.
- **Causa confirmada:** la API seguía viva, pero Mongoose bufferizaba cada consulta hasta el timeout de selección de servidor y el manejador genérico devolvía 500 `INTERNAL_ERROR`; `/api/health` respondía 200 `ok` con `database: disconnected`. `connectDB` solo se ejecutaba al arrancar y `startServer` hacía `process.exit(1)` si fallaba; `node --watch` no reinicia un proceso terminado.
- **Solución aplicada (2026-12-06):** la API arranca en modo degradado y reintenta con retroceso de 2 s a 30 s; listeners de conexión; `/api/health` responde 503 `degraded` con `Retry-After`; un guard de `/api` devuelve 503 `DATABASE_UNAVAILABLE` antes de consultar; los errores de Mongo se mapean a 503.
- **Verificación:** `node --test --test-concurrency=1 test/health.test.js test/databaseErrors.test.js` → 6/6; `npm run test:backend` → 263/263. En vivo: con la API en marcha se detuvo `27018`; `/api/health` respondió 503 en 4 ms, `/api/locations` 503 en 4 ms y el proceso siguió vivo; al reiniciar `27018`, `/api/health` y `/api/locations` volvieron a 200 sin reiniciar la API.
- **Prevención:** `test/health.test.js` cubre 200/503 y el guard; `test/databaseErrors.test.js` cubre el mapeo 503; `/api/health` se usa como readiness y no como liveness.
## `node --watch` reiniciaba la API al cargar Chivito y dejaba el puerto ocupado

- **Síntoma:** al preguntar a Chivito, la petición se cortaba y la API dejaba de responder; el mapa mostraba error al cargar los POI. Había dos procesos `npm run dev` y un proceso huérfano escuchando en `3000`.
- **Causa confirmada:** `node --watch` vigilaba `node_modules`; la carga del modelo de embeddings tocó `onnxruntime-node/dist/version.js`, el watcher reinició la API en medio de la consulta y el segundo watcher falló con `EADDRINUSE`. El proceso anterior quedó huérfano y el watcher quedó esperando un cambio de archivo.
- **Solución aplicada (2026-12-06):** se eliminaron los dos stacks, se restringió `dev` con `--watch-path` y `--watch-kill-signal=SIGKILL`, el apagado cierra conexiones ociosas y fuerza el resto a los 5 s, y la instancia estable se levanta con `npm start`.
- **Verificación:** `npm run dev` en `3001` reinició al tocar `databaseGuard.js` sin `EADDRINUSE` (PID 18244 → 7980). Chivito respondió con citas en 16,7 s y la API siguió en el mismo PID (18856) con `health=200`. La base conserva 26 POI, 23 panoramas, 10 activos, 21 fuentes y 594 fragmentos. El servicio `27017` quedó detenido y en inicio manual.
- **Prevención:** usar `npm start` para la instancia de uso y `npm run dev` solo al editar código; no volver a `node --watch` sin `--watch-path`; comprobar que solo haya un proceso escuchando en `3000`.

## El login devolvía 403 por abrir la SPA en `127.0.0.1:4200`

- **Síntoma:** al iniciar sesión, la SPA mostraba «El origen de la solicitud no está autorizado» y no dejaba entrar; la cuenta del administrador seguía activa.
- **Causa confirmada:** `CORS_ORIGIN` solo contenía `http://localhost:4200`. El navegador envía como `Origin` el alias usado en la barra de direcciones, de modo que `http://127.0.0.1:4200` era rechazado por `requireTrustedOrigin` con `403 UNTRUSTED_ORIGIN` antes de validar las credenciales.
- **Solución aplicada (2026-12-06):** añadir `http://127.0.0.1:4200` a `CORS_ORIGIN` en el `.env` local, reiniciar la API y dejar ambos alias documentados en `.env.example`. No se desactivó la validación de origen.
- **Verificación:** `POST /api/auth/login` con `Origin: http://localhost:4200` y con `Origin: http://127.0.0.1:4200` devuelve `401 INVALID_CREDENTIALS` (origen aceptado) en lugar de `403`; `/api/health` responde `200` y la SPA responde `200` en `http://127.0.0.1:4200`.
- **Prevención:** en desarrollo, `CORS_ORIGIN` incluye `localhost` y `127.0.0.1` en el puerto de la SPA; en producción solo se listan los dominios reales y nunca `*`.

## La guía respondía con fragmentos tangenciales a preguntas de personas y propiedad

- **Síntoma:** «que es un pato?» respondía con la ficha del bahareque; «quien fue juan de ampies?» citaba el Paseo Generalísimo Francisco de Miranda; «¿Quién fue Juan Crisóstomo Falcón?» respondía con el Museo José María Cruxent; «¿A quién le pertenecía la Casa de los Arcaya?» devolvía la ficha arquitectónica sin la familia. El bot no se abstenía porque la similitud superaba 0,6.
- **Causa confirmada:** la recuperación aceptaba cualquier fragmento por encima del umbral semántico y no comprobaba la entidad ni el aspecto preguntado. El corpus no tiene capa de personas ni de propiedad, y el filtro de POI se aplicaba después de elegir candidatos, cuando los tres primeros puestos ya estaban ocupados por fragmentos ajenos. Además, `\b` con caracteres acentuados no coincidía con «fundó» y varios patrones con raíz truncada (`curios`, `arquitectur`) fallaban por el mismo límite de palabra.
- **Solución aplicada (2026-12-07):** registro de entidades con alias («Casa de los Arcaya» → «Casa Balcón de los Arcaya»), filtro de evidencia por entidad antes de elegir candidatos, cobertura por aspecto con respuesta parcial transparente, puerta de dominio (fuera de alcance sin citas), rechazo de inyecciones y normalización sin tildes antes de aplicar los patrones.
- **Verificación:** `node --test --test-concurrency=1 test/answerability.test.js test/assistant.test.js` → 61/61; `npm run test:backend` → 274/274; `node scripts/evaluateRagCorpus.js --dataset corpus/evaluation/rag-golden-v6.json` → 46/46, `falseAnswerRate=0`, `outOfScopeCitationRate=0`, `decisionAccuracy=1`, `citationValidity=1` y p95 82 ms; `npm run e2e:rag` → 59 aprobadas + 1 omitida por diseño, 0 fallos.
- **Prevención:** el golden v6 incluye hechos prohibidos por caso («Paseo Generalísimo», «bahareque», «Banda Sinfónica», «Paraguaná») y `test/answerability.test.js` cubre alias, aspectos y decisión sin base de datos.

## S-024 y S-025 estaban declaradas técnicas, pero el alcance técnico las excluía

- **Síntoma:** el asistente técnico existía para admin, historiador e inspector, pero «¿Qué es el adobe?» o «¿Cómo se construye un muro de tapial?» solo se respondían en turismo; en técnico no había evidencia de S-024/S-025. Las fuentes declaraban `assistantScopes: ["tourist","technical"]`, lo que ocultaba la incoherencia.
- **Causa confirmada:** `scopeRules('technical')` fijaba `includeContext: false` y `loadIndex` solo aceptaba `usagePolicy: final`; S-024/S-025 son `context` C. Además, el turista no tenía una puerta que separara la pregunta técnica de la ficha turística.
- **Solución aplicada (2026-12-07):** el alcance técnico acepta `context` C y mantiene el filtro `assistantScopes: technical`; se activa `RAG_TECHNICAL_ENABLED=true`; el turista deriva tapia/adobe/bahareque con `TECHNICAL_SCOPE`; Telegram y MCP revalidan `assistant.inspection` y `mustChangePassword`.
- **Verificación:** `npm run test:backend` → 278/278; `rag-golden-v7.json` → 62/62, `unmetTargets` vacío, p95 69 ms; E2E con corpus activo → casos de guía B/E/C/F y 25 lugares aprobados; la corrida completa quedó 58+1+1 por un timeout intermitente de `content.spec.ts`, que pasó aislado; API en vivo `technical.enabled=true` y `technical.available=true`.
- **Prevención:** el caso técnico de `assistant.test.js` usa S-024/S-025 como `context` C con `assistantScopes: technical`; el golden v7 incluye seis casos técnicos y dos de derivación turística.

## El turista respondía con S-025 cuando la pregunta técnica no coincidía con el patrón

- **Síntoma:** «¿Cómo se prepara la mezcla de barro para construir en Coro?» devolvía en turismo la definición de adobe de S-025. «¿Qué es el adobe?» sí se derivaba, pero la frontera dependía de la frase exacta.
- **Causa confirmada:** los fragmentos de S-024/S-025 declaraban `assistantScopes: ["tourist","technical"]`; `loadIndex('tourist')` los cargaba y el desvío se decidía con `TECHNICAL_TOPIC_PATTERN` antes de recuperar. Un término técnico no listado («mezcla de barro») pasaba la puerta.
- **Solución aplicada (2026-12-07):** los manifiestos S-024/S-025 quedan solo `technical`; `rag:sync-scopes` actualizó los 22 fragmentos activos de la base local y registró dos eventos `source.scopes.updated`; el patrón turístico se amplió a `tapial`, `muro de tapial`, `mezcla de barro` y `preparar la mezcla`.
- **Verificación:** `npm run test:backend` 287/287; `rag-golden-v8.json` 73/73; sonda en vivo: «¿Qué es el adobe?» y «¿Cómo se construye un muro de tapial?» → `TECHNICAL_SCOPE`; «mezcla de barro» ya no cita S-025; `SourceChunk` de S-024/S-025 en la base local solo `technical`.
- **Prevención:** `test/assistant.test.js` incluye la frontera con S-024 técnico y la derivación de «muro de tapial»/«mezcla de barro»; `test/technicalAnswerability.test.js` cubre los aspectos técnicos.

## Una pregunta técnica con dos aspectos se abstenía aunque el corpus tuviera ambos datos

- **Síntoma:** «¿Qué es el adobe y su tiempo de curado?» devolvía abstención con el mensaje técnico, aunque S-024 contiene la definición y el curado.
- **Causa confirmada:** el vector de la pregunta completa diluía la similitud; la definición quedaba en 0,215 y el umbral global la rechazaba. El curado entraba, pero el filtro de sujeto/definición no encontraba el término y se abstenía.
- **Solución aplicada (2026-12-07):** aceptación por cobertura de aspecto con umbral 0,2, filtro de sujeto que también consulta las preguntas curadas del fragmento, y recuperación por aspecto. La cobertura sigue exigiendo el dato y el aviso parcial declara lo que falta.
- **Verificación:** `rag-golden-v8.json` caso `v8-tech-17` → `answer`, `coveredAspects: [definition, curing]`, «30 días» y «ladrillo»; sonda real contra el corpus eval con la misma respuesta; 287/287 backend.
- **Prevención:** el golden v8 incluye el caso multiaspecto y `test/technicalAnswerability.test.js` cubre cobertura/parcial.

## Regenerar el QR invalidaba el código impreso que ya estaba colocado

- **Síntoma:** después de generar un QR e imprimirlo, volver a pulsar «Generar» en la ficha del
  POI producía un token nuevo. El QR pegado en el lugar respondía `INVALID_CHECK_IN_TOKEN` y
  los visitantes nuevos no podían hacer check-in.
- **Causa confirmada:** `rotateLocationCheckInToken` generaba un token aleatorio, reemplazaba
  `Location.checkInTokenHash` e incrementaba `checkInTokenVersion` en cada llamada. El token
  en claro solo se devolvía una vez y no existía forma de recuperarlo ni de reimprimir el mismo
  QR.
- **Solución aplicada (2026-12-08):** token estable con HMAC-SHA256 de `locationId`, versión y
  `CHECKIN_QR_SECRET`; `POST /api/admin/locations/:id/qr` genera o reimprime de forma
  idempotente; `POST .../qr/rotate` queda como invalidación explícita. El hash se conserva para
  aceptar los QR legados. La primera emisión audita `location.qr.generated`; las reimpresiones
  no escriben auditoría.
- **Verificación:** `npm run test:backend` 288/288; prueba «reimprimir el QR no invalida la
  copia que ya está colocada»; E2E `coro-aventura.spec.ts` 10/10.
- **Prevención:** `test/adventures.test.js` cubre reimpresión idempotente e invalidación
  explícita; el script `qr:generate` solo invalida con `--force`.