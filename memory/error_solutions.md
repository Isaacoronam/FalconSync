# Soluciones verificadas

Los errores de un ámbito se detallan en su memoria local. La tabla siguiente es
el índice oficial; las entradas globales se conservan completas debajo.

## Índice de errores locales

| Fecha | Ámbito | Error | Detalle |
|---|---|---|---|
| 2026-11-28 | Backend | Chivito queda en preparación con el backend en el standalone 27017 | [projects/backend/memory/error_solutions.md](../projects/backend/memory/error_solutions.md) |
| — | Backend | Conservación y evidencia fallan sin replica set | [projects/backend/memory/error_solutions.md](../projects/backend/memory/error_solutions.md) |
| 2026-11-24 | Backend | La regresión v2 falla al evaluarla contra el corpus expandido | [projects/backend/memory/error_solutions.md](../projects/backend/memory/error_solutions.md) |
| 2026-11-25 | Backend | La evaluación v3 baja a 123/125 al eliminar falsos positivos léxicos | [projects/backend/memory/error_solutions.md](../projects/backend/memory/error_solutions.md) |
| 2026-11-23 | Backend | El replica set de 27018 se pierde y la base de desarrollo queda vacía | [projects/backend/memory/error_solutions.md](../projects/backend/memory/error_solutions.md) |
| 2026-11-25 | Backend | grammY no expone `ReplyKeyboardRemove` como export nombrado en ESM | [projects/backend/memory/error_solutions.md](../projects/backend/memory/error_solutions.md) |
| 2026-11-25 | Backend | El índice único sparse de `sourceActionKey` rechaza varios reportes web | [projects/backend/memory/error_solutions.md](../projects/backend/memory/error_solutions.md) |
| 2026-11-25 | Backend | `/cerca` falla después de pedir la ubicación con «ReplyKeyboardRemove is not a constructor» | [projects/backend/memory/error_solutions.md](../projects/backend/memory/error_solutions.md) |
| 2026-11-26 | Backend | El RAG mezclaba «ciudad de Coro» con «Ciudad Deportiva» y respondía rutas con fragmentos tangenciales | [projects/backend/memory/error_solutions.md](../projects/backend/memory/error_solutions.md) |
| 2026-11-27 | Backend | El bot de Telegram no inicia aunque `TELEGRAM_ENABLED=true` | [projects/backend/memory/error_solutions.md](../projects/backend/memory/error_solutions.md) |
| 2026-11-18 | Frontend | E2E de scroll del mapa intermitente en Edge headless | [projects/frontend/memory/error_solutions.md](../projects/frontend/memory/error_solutions.md) |
| 2026-12-04 | Backend | El historial de conservación sin `eventId` provoca NG0955 en Angular 22 | [projects/backend/memory/error_solutions.md](../projects/backend/memory/error_solutions.md) |
| 2026-12-05 | Backend | La suite de evidencia esperaba 403 y el nuevo permiso devuelve 404 | [projects/backend/memory/error_solutions.md](../projects/backend/memory/error_solutions.md) |
| 2026-12-06 | Frontend | El envío de una propuesta nueva no era visible y el aviso se perdía al navegar | [projects/frontend/memory/error_solutions.md](../projects/frontend/memory/error_solutions.md) |
| 2026-12-06 | Backend | `structure.test.js` no reconocía el módulo `api/content` | [projects/backend/memory/error_solutions.md](../projects/backend/memory/error_solutions.md) |
| 2026-12-06 | Backend | La eliminación de cuenta devolvía 429 al repetir la suite completa | [projects/backend/memory/error_solutions.md](../projects/backend/memory/error_solutions.md) |
| 2026-12-06 | Frontend | La tabla de reportes documentales no mostraba el título | [projects/frontend/memory/error_solutions.md](../projects/frontend/memory/error_solutions.md) |
| 2026-12-06 | Backend | Los fixtures de `HeritageAsset` sin `locationId` chocan con el índice único sparse | [projects/backend/memory/error_solutions.md](../projects/backend/memory/error_solutions.md) |
| 2026-12-06 | Frontend | Las páginas de activos no resolvían sus imports relativos | [projects/frontend/memory/error_solutions.md](../projects/frontend/memory/error_solutions.md) |
| 2026-12-06 | Backend | La base de desarrollo perdió los 360 y las coordenadas al cambiar el `dbpath` | [projects/backend/memory/error_solutions.md](../projects/backend/memory/error_solutions.md) |
| 2026-12-06 | Backend | La API parecía caerse al apagar MongoDB | [projects/backend/memory/error_solutions.md](../projects/backend/memory/error_solutions.md) |
| 2026-12-06 | Backend | `node --watch` reiniciaba la API al cargar Chivito y dejaba el puerto ocupado | [projects/backend/memory/error_solutions.md](../projects/backend/memory/error_solutions.md) |
| 2026-12-06 | Backend | El login devolvía 403 por abrir la SPA en `127.0.0.1:4200` | [projects/backend/memory/error_solutions.md](../projects/backend/memory/error_solutions.md) |
| 2026-12-07 | Backend | La guía respondía con fragmentos tangenciales a preguntas de personas y propiedad | [projects/backend/memory/error_solutions.md](../projects/backend/memory/error_solutions.md) |
| 2026-12-07 | Backend | S-024/S-025 declaradas técnicas pero excluidas del alcance técnico | [projects/backend/memory/error_solutions.md](../projects/backend/memory/error_solutions.md) |
| 2026-12-07 | Backend | El turista citaba S-025 cuando la pregunta técnica no coincidía con el patrón | [projects/backend/memory/error_solutions.md](../projects/backend/memory/error_solutions.md) |
| 2026-12-07 | Backend | Una pregunta técnica multiaspecto se abstenía por dilución del vector | [projects/backend/memory/error_solutions.md](../projects/backend/memory/error_solutions.md) |

## Errores globales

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

## OpenAPI falla al parsear una descripción con dos puntos y backticks

- **Síntoma:** el validador YAML reporta `Nested mappings are not allowed in compact mappings`
  en la descripción de `options`.
- **Causa confirmada:** un escalar plano contenía `` `answerType: clarification` ``; los dos
  puntos se interpretaban como otro mapeo.
- **Solución aplicada (2026-11-25):** entrecomillar la descripción completa.
- **Verificación:** `yaml.parse` cargó 47 rutas y 68 esquemas, con `/channels/telegram` y
  `/channels/telegram/link-code` presentes.

## Regenerar el QR invalidaba el código impreso que ya estaba colocado

- **Síntoma:** volver a generar el QR de un POI producía un token nuevo y el QR pegado en el
  lugar respondía `INVALID_CHECK_IN_TOKEN`; los visitantes nuevos no podían hacer check-in.
- **Causa confirmada:** cada llamada a `/qr/rotate` reemplazaba el hash y el token en claro
  solo se devolvía una vez; no existía reimpresión idempotente.
- **Solución aplicada (2026-12-08):** token estable HMAC-SHA256 por lugar y versión;
  `POST /api/admin/locations/:id/qr` reimprime sin invalidar y `/qr/rotate` queda como
  invalidación explícita. Los tokens legados se aceptan por su hash.
- **Verificación:** backend 288/288; E2E `coro-aventura.spec.ts` 10/10.
- **Detalle:** [`projects/backend/memory/error_solutions.md`](../projects/backend/memory/error_solutions.md).

## El escáner QR quedaba inutilizable sin `BarcodeDetector`

- **Síntoma:** en Edge/Windows, Firefox y Safari el botón de cámara se deshabilitaba; la entrada
  manual por JSON no era un respaldo usable y el token se perdía a los 15 minutos.
- **Causa confirmada:** el componente exigía `window.BarcodeDetector` y el servicio de sesión
  aplicaba un TTL artificial.
- **Solución aplicada (2026-12-08):** `jsQR` para cámara y foto, sin TTL, con acceso desde el
  menú y el mapa.
- **Verificación:** frontend 143/143; build correcto; E2E 10/10 con foto del QR.
- **Detalle:** [`projects/frontend/memory/error_solutions.md`](../projects/frontend/memory/error_solutions.md).
