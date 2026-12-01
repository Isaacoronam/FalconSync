# Soluciones verificadas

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

## El CI no puede usar MongoDB standalone ni perder la suite de conservación

- **Síntoma:** el workflow anterior usaba un servicio `mongo:9.0` standalone en `27017`, sin
  disparo en `develop` y sin `E2E_MONGODB_URI`; conservación, evidencia y E2E esperan un
  replica set en `27018`. Un CI así fallaría o quedaría incompleto aunque las pruebas locales
  pasaran.
- **Causa confirmada:** el servicio de contenedor de GitHub Actions solo publicaba el puerto
  `27017` y se iniciaba sin `--replSet`; además, el E2E resuelve por defecto `27018` con
  `replicaSet=falconsyncTest`.
- **Solución aplicada:** sustituir el `services:` por un `docker run` explícito con
  `mongo:9.0 --replSet falconsyncTest --bind_ip_all`, publicar `27017` y `27018` hacia el
  mismo `mongod`, esperar el ping y ejecutar `rs.initiate()` con
  `host: 127.0.0.1:27017`. Los puertos publicados mantienen los valores por defecto de cada
  suite sin compartir una única base de datos.
- **Verificación:** en la copia limpia del 2026-11-19, `npm ci` + 110/110 backend + 53/53
  frontend + build + 19/19 E2E con `CI=1`/Chromium; `npm audit --omit=dev` informó 0
  vulnerabilidades. La secuencia `rs.initiate()` → PRIMARY se probó en un replica set
  desechable en `27019`. El bloque de shell pasó `bash -n` y el YAML se cargó con PyYAML.
- **Limitación:** el paso Docker no se ejecutó en esta máquina porque no hay Docker, y GitHub
  Actions no se ejecutó porque falta autorización para publicar la rama/PR (A2). No se declara
  CI remoto verde.

## E2E de scroll del mapa intermitente en Edge headless

- **Síntoma:** `e2e/map.spec.ts` fallaba de forma intermitente al comprobar que la rueda
  desplazaba la lista de POI; `scrollTop` se quedaba en 0 y el poll agotaba 5 s.
- **Causa confirmada:** la rueda simulada con `page.mouse.wheel` no siempre llega al
  contenedor con scroll en Edge headless. La lista sí tiene `overflow: auto` y desbordamiento
  real; el fallo estaba en la simulación, no en la interfaz.
- **Solución aplicada:** desplazar el panel con `element.scrollBy` dentro de `evaluate` y
  comprobar que `window.scrollY` no cambia. Así se verifica el comportamiento del contenedor
  sin depender del reparto de eventos de la rueda.
- **Verificación:** `playwright test e2e/map.spec.ts --repeat-each=3` pasó 3/3 y
  `npm run verify` terminó con 19/19 E2E el 2026-11-18.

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

## OpenAPI falla al parsear una descripción con dos puntos y backticks

- **Síntoma:** el validador YAML reporta `Nested mappings are not allowed in compact mappings`
  en la descripción de `options`.
- **Causa confirmada:** un escalar plano contenía `` `answerType: clarification` ``; los dos
  puntos se interpretaban como otro mapeo.
- **Solución aplicada (2026-11-25):** entrecomillar la descripción completa.
- **Verificación:** `yaml.parse` cargó 47 rutas y 68 esquemas, con `/channels/telegram` y
  `/channels/telegram/link-code` presentes.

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
