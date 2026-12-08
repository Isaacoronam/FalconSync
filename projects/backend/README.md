# FalconSync Backend

API REST para los puntos de interés patrimonial de Coro, con autenticación y permisos.

## Requisitos

- Node.js 26.13.0
- MongoDB 9.0.4 local. La aplicación y todas las suites usan el replica set de un nodo en
  `127.0.0.1:27018` (`replicaSet=falconsyncTest`), porque la guía RAG, conservación y
  evidencia usan transacciones. `127.0.0.1:27017` no forma parte de FalconSync.

## Estructura

```text
projects/backend/
├── index.js                  # Aplicación Express (createApp) y montaje de rutas
├── bin/server.js             # Arranque del proceso: conexión a MongoDB, puerto y apagado ordenado
├── api/                      # Módulos HTTP: rutas y controladores por dominio
│   ├── admin/                # Administración de POI, aventuras, cuentas y auditoría (/api/admin)
│   ├── adventures/           # Aventuras publicadas y progreso (/api/adventures)
│   ├── assistant/            # Consultas RAG turístico y técnico (/api/assistant)
│   ├── auth/                 # Registro, sesión y contraseña (/api/auth)
│   ├── check-ins/            # Check-in por QR y geocerca (/api/check-ins)
│   ├── conservation/         # Activos, reportes, inspecciones e intervenciones (/api)
│   ├── content/              # Mesa editorial del historiador (/api/content)
│   ├── heritage-assets/      # Catálogo y edición técnica versionada (/api/heritage-assets)
│   ├── historical-reports/   # Reportes histórico-documentales (/api/historical-reports)
│   ├── evidence/             # Evidencia privada de conservación (/api/evidence)
│   ├── locations/            # Catálogo público de POI (/api/locations)
│   ├── realtime/             # Ticket Socket.IO y notificaciones propias (/api/realtime)
│   ├── uploads/              # Imágenes públicas de POI (/api/uploads)
│   └── users/                # Perfil privado, avatar y fotos de check-in (/api/profile)
├── microservices/            # Servicios de negocio, evidencia, RAG, Telegram, MCP y tiempo real
├── databases/                # Conexión (db.js) y modelos Mongoose (models/)
├── middlewares/              # Autenticación, errores, origen, límites de peticiones y carga de archivos
├── helpers/                  # Configuración (env.js, falcon.js), geografía, validación y HttpError
├── seeders/                  # Carga idempotente de POI, activos patrimoniales y aventuras
├── scripts/                  # Utilidades de línea de comandos: administrador, QR, roles y backfills
├── test/                     # Pruebas node:test (ver ../../memory/architecture_decisions.md y memory/README.md)
├── uploads/                  # Archivos subidos en ejecución; no versionados
│   ├── images/               # Público: imágenes de POI (UPLOAD_DIR)
│   ├── documents/            # Privado: avatares, fotos de check-in y evidencia (UPLOAD_PRIVATE_DIR)
│   └── apks/                 # Reservado para la distribución de la app de campo
├── assets/qr-codes/          # QR de check-in generados; contienen tokens y no se versionan
├── logs/                     # Registros de PM2; no versionados
├── public/                   # Activos estáticos públicos de la API (vacío por ahora)
├── .env.example              # Variables de entorno de referencia
└── package.json
```

Las rutas por defecto de `uploads/` se calculan desde la raíz del backend, no desde el
directorio de arranque. La configuración de PM2 para producción vive en
`infra-docs/infra/pm2/ecosystem.config.cjs`; el backend no mantiene una copia canónica.

## Puesta en marcha

```bash
npm install
cp .env.example .env
# Completar JWT_ACCESS_SECRET, JWT_REFRESH_SECRET y ADMIN_* en .env
npm run seed
npm run create-admin
npm start
```

En Windows, crear `.env` manualmente a partir de `.env.example` si `cp` no está disponible.
Los secretos JWT deben tener al menos 32 caracteres y no deben reutilizarse.

Para una instancia estable usa `npm start` (sin watcher). `npm run dev` recarga solo los
cambios del código fuente; ya no vigila `node_modules`, `uploads` ni `logs`.

La API queda en `http://localhost:3000`.

Si el puerto ya está ocupado, el arranque se detiene con un mensaje explícito. Detén la
instancia anterior (`netstat -ano | findstr :3000`) antes de iniciar una nueva. El log de
arranque incluye el PID de la instancia que queda escuchando.

## Comandos

```bash
npm run dev          # recarga solo código fuente (api, bin, databases, helpers, microservices, middlewares, seeders, scripts, index.js)
npm start            # servidor estable, sin watcher
npm run seed         # inserta los POI ausentes (25 publicados) y aplica patrimonialStatus
npm run seed:assets  # crea los 10 activos patrimoniales enlazados a sus POI
npm run seed:assets:verify # comprueba activos, geometría y enlace al POI
npm run seed:sync    # actualiza fichas, verificación y radios; conserva estado e isProvisional
npm run seed:verify  # comprueba existencia, publicación y desviación de coordenadas
npm run seed:adventures        # crea o actualiza la Ruta del Casco Histórico
npm run seed:adventures:verify # verifica publicación, orden y paradas disponibles
npm run seed:demo-profile      # requiere DEMO_PROFILE_EMAIL y DEMO_PROFILE_PASSWORD; --apply lo crea
npm run backfill:usernames     # asigna username a cuentas anteriores al perfil
npm run publish:pois # publica los POI del seed que sigan en borrador; usa --apply para guardar
npm run qr:generate  # genera o reimprime el QR estable en assets/qr-codes/; usa --apply; --force invalida
npm run create-admin # bootstrap idempotente del administrador
npm test             # suite de backend
pm2 start ../../infra-docs/infra/pm2/ecosystem.config.cjs # producción (opcional; logs en logs/)
```

## Endpoints

Lectura pública:

- `GET /api/health` (200 con base conectada; 503 degradado sin base, con `Retry-After`)
- `POST /api/assistant/tourist/query` (`{ question, locationId?, locale? }`; citas y abstención)
- `GET /api/locations?page=1&limit=50&category=religious&circuit=casco-historico&tag=unesco`
- `GET /api/locations?includeProvisional=true` (compatibilidad del mapa; ya no hay borradores)
- `GET /api/locations/near?lat=11.4075&lng=-69.6778&radius=500`
- `GET /api/locations/:slug`
- `GET /api/adventures?page=1&limit=20`
- `GET /api/adventures/:slug`

Autenticación:

- `POST /api/auth/register` (crea cuenta pendiente; no inicia sesión)
- `POST /api/auth/resend-verification`
- `POST /api/auth/verify-email`
- `POST /api/auth/consent`
- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `POST /api/auth/change-password`
- `POST /api/auth/delete-account` (contraseña actual y confirmación `ELIMINAR`)

Documentos legales y consentimiento:

- `GET /api/legal/documents`
- `GET /api/legal/documents/:slug`
- `GET /api/legal/status` (autenticado)
- `POST /api/legal/accept` (autenticado, re-consentimiento)
- `GET /api/admin/legal/consent-records` y `/export` (admin)
- `GET /api/admin/legal/consent-records/:id/certificate` (admin)
- `POST /api/admin/legal/anchors` y `GET /api/admin/legal/anchors/:id/verify` (admin)

Correo transaccional:

- `npm run mail:assets` (genera el emblema y el panorama de correo desde las fuentes de marca)
- `npm run mail:preview` (genera `logs/email-preview.html` y `.txt` con datos falsos)
- Plantilla: `microservices/email/verificationEmail.js`; el sistema visual está en
  [`../../infra-docs/anexos/DISENO-UX.md`](../../infra-docs/anexos/DISENO-UX.md).

Aventuras y check-in (autenticado):

- `GET /api/adventures/:slug/progress`
- `POST /api/check-ins` (JSON o `multipart/form-data` con `image` opcional)

Perfil privado (autenticado):

- `GET /api/profile/me`
- `PATCH /api/profile/me` (`{ name?, username?, bio? }`)
- `GET /api/profile/avatar`
- `POST /api/profile/avatar` (`multipart/form-data`, campo `image`)
- `DELETE /api/profile/avatar`
- `GET /api/profile/check-ins/:checkInId/photo`

Mesa editorial (solo `historian`; `content.edit` / `content.review`):

- `GET /api/content?scope=mine|review&status=&page=&limit=`
- `GET /api/content/targets?q=` y `GET /api/content/targets/:id`
- `GET /api/content/:id`
- `POST /api/content` (crea un borrador con snapshot)
- `PATCH /api/content/:id`, `POST /api/content/:id/submit` y `POST /api/content/:id/review`
  con `If-Match`; el autor no revisa su propia propuesta.

Reportes histórico-documentales (solo `historian`; `historical.report.create` /
`historical.report.review`):

- `GET /api/historical-reports?scope=mine|review&status=&category=&priority=&page=&limit=`
- `GET /api/historical-reports/:id`
- `POST /api/historical-reports` (POI publicado, categoría, prioridad y hasta 5 fuentes URL)
- `PATCH /api/historical-reports/:id` y `POST /api/historical-reports/:id/review` con
  `If-Match`; el autor no revisa su propio reporte. Un reporte aceptado se vincula a una
  propuesta editorial y se resuelve al aprobarla.

Activos patrimoniales (consulta pública; edición solo admin con `asset.edit`):

- `GET /api/heritage-assets` y `GET /api/heritage-assets/:id`
- `PATCH /api/heritage-assets/:id` con `If-Match`, `changeReason` ≥ 10 y campos técnicos;
  incrementa `version`, crea `HeritageAssetVersion` y auditoría.
- `GET /api/heritage-assets/:id/versions` con `asset.edit` o `audit.read`.

Asistente técnico (capacidad `assistant.inspection`):

- `POST /api/assistant/inspection/query` (`{ question, conversationId?, locale? }`; fuentes A/B/C)

El núcleo RAG inicial usa recuperación léxica y respuestas extractivas; no llama a un
proveedor de IA. Incluye citas literales de hasta 25 palabras o abstención. Las consultas
turísticas anónimas no se persisten; las conversaciones técnicas se conservan 90 días con TTL.
Los endpoints responden `503 ASSISTANT_UNAVAILABLE` hasta que exista corpus activo,
verificado y elegible. Ambos asistentes permanecen desactivados por defecto:
`RAG_TOURIST_ENABLED` y `RAG_TECHNICAL_ENABLED` solo se habilitan tras evaluar el corpus
dorado; `RAG_CORPUS_VERSION` identifica la versión publicada. El catálogo y la ingesta
aprobada de fuentes siguen pendientes.

Administración (rol `admin`):

- `GET /api/admin/summary`
- `GET /api/admin/users?q=&role=&active=&page=&limit=` (consulta paginada; límite máximo 50)
- `GET /api/admin/locations?q=&status=&category=&circuit=&tag=&page=&limit=`
- `GET /api/admin/locations/:id`
- `POST /api/admin/locations`
- `PATCH /api/admin/locations/:id`
- `DELETE /api/admin/locations/:id` (borrado lógico)
- `POST /api/admin/locations/:id/restore`
- `POST /api/admin/locations/:id/images` (`multipart/form-data`, campo `image`)
- `DELETE /api/admin/locations/:id/images` (`{ "url": "..." }`)
- `POST /api/admin/locations/:id/qr?format=svg|png` (genera o reimprime sin invalidar)
- `POST /api/admin/locations/:id/qr/rotate?format=svg|png` (invalida y genera la siguiente versión)
- `GET /api/admin/adventures?q=&status=&page=&limit=`
- `GET /api/admin/adventures/:id`
- `POST /api/admin/adventures`
- `PATCH /api/admin/adventures/:id`
- `DELETE /api/admin/adventures/:id` (borrado lógico)
- `POST /api/admin/adventures/:id/publish`
- `POST /api/admin/adventures/:id/archive`
- `POST /api/admin/adventures/:id/restore`
- `POST /api/admin/adventures/:id/stops`
- `PATCH /api/admin/adventures/:id/stops/:stopId`
- `DELETE /api/admin/adventures/:id/stops/:stopId`
- `PUT /api/admin/adventures/:id/stops/reorder` (`{ "order": ["stopId1", "stopId2"] }`)
- `GET /api/admin/audit?page=&limit=&action=&entityId=`

Las imágenes públicas de POI se sirven desde `/api/uploads/...`. Los avatares y las fotos de
check-in se guardan en `uploads/documents/` y solo se sirven por los endpoints autenticados de
perfil.

El resumen de producto está en [`../../infra-docs/PRODUCTO.md`](../../infra-docs/PRODUCTO.md).
El detalle de cookies, rotación de refresh, roles y límites está en
[`../../infra-docs/anexos/AUTENTICACION.md`](../../infra-docs/anexos/AUTENTICACION.md). El CRUD de
POI, imágenes y auditoría está en
[`../../infra-docs/anexos/ADMINISTRACION.md`](../../infra-docs/anexos/ADMINISTRACION.md). El
diseño de aventuras, QR, geocercas y check-in está en
[`../../infra-docs/anexos/AVENTURAS.md`](../../infra-docs/anexos/AVENTURAS.md). El perfil privado,
avatar y fotos están en [`../../infra-docs/anexos/PERFIL.md`](../../infra-docs/anexos/PERFIL.md).

## Seguridad

- Access token de 15 minutos en memoria; refresh de 7 días en cookie `httpOnly`,
  `SameSite=Strict` y `Path=/api/auth`.
- Refresh con rotación y hash persistido en `RefreshSession`.
- `tokenVersion` por usuario para revocar sesiones al cambiar la contraseña.
- `bcryptjs` con coste 12.
- Rate limit en registro, verificación, consentimiento, login, refresh y cambio de contraseña.
- Verificación de correo antes de activar la cuenta y consentimiento separado de Términos y
  Privacidad, con evidencia append-only y anclas diarias. Ver
  [`../../infra-docs/anexos/LEGAL.md`](../../infra-docs/anexos/LEGAL.md).
- Las imágenes de avatar, POI y check-in se re-codifican con `sharp` para eliminar EXIF/GPS. El
  check-in guarda la ubicación redondeada, no la posición exacta.
- La eliminación de cuenta exige la contraseña actual y `ELIMINAR`, anonimiza la cuenta y borra
  el contenido personal. La evidencia de consentimiento se conserva por el plazo legal. Los
  roles administrativos o institucionales no pueden autodestruirse.
- `CORS` con credenciales y comprobación de origen en endpoints con cookie.
- El administrador creado por bootstrap debe cambiar la contraseña en el primer acceso.
- El CRUD administrativo exige rol `admin`; la lista y el detalle normal devuelven los 25
  POI publicados. `includeProvisional=true` sigue disponible por compatibilidad, pero ya no
  hay borradores en el catálogo. Los 23 habilitan detalle, aventura y check-in.
- Los QR de check-in se generan o reimprimen con `npm run qr:generate -- --apply` y quedan
  en `assets/qr-codes/`, fuera de Git porque contienen tokens. `--force` invalida las copias
  anteriores; sin él, la reimpresión conserva el mismo QR.
- Las imágenes públicas se validan por firma binaria (JPEG/PNG/WebP), con límite de 5 MB y 8
  por POI. El adaptador local vive en `microservices/storage/` y puede sustituirse por otro
  almacenamiento.
- Los avatares y las fotos de check-in se validan por MIME y firma binaria, se limitan a 5 MB
  y se guardan en `uploads/documents/`, fuera del prefijo público.
- Las fotos de check-in solo se sirven al dueño del check-in; otro usuario recibe `404`.
- El perfil es privado: no hay rutas públicas por `username` ni directorio de usuarios.
- El QR de check-in es estable: token HMAC-SHA256 de 43 caracteres, hash persistido con
  `select: false`, comparación en tiempo constante y reimpresión idempotente. Solo una
  invalidación explícita cambia el QR; no caduca por tiempo. Los tokens legados se aceptan por
  su hash hasta que el lugar se invalide.
- La geocerca Haversine se valida solo en servidor; el radio por POI es configurable entre 10
  y 500 m (50 m por defecto).
- El check-in tiene rate limit propio (30 intentos por usuario autenticado cada 15 minutos) y
  no registra tokens en logs ni en auditoría.

## Seed y fuentes

El seed es idempotente y actualiza los documentos por `slug`. Las coordenadas se obtuvieron
de OpenStreetMap, Wikidata/Wikipedia y un Plus Code verificable. El estado de conservación
se deja como `unknown` porque no se dispone de una fuente verificada.

Cada POI incluye en `images` una ruta pública con el formato
`/images/locations/<slug>.jpg`. La API devuelve ese campo tal cual; los archivos los sirve
el frontend desde su carpeta `src/assets/images/locations/`. Las imágenes fueron suministradas
por el responsable del proyecto y su autoría y licencia están pendientes de verificación.

La **Cruz de los Enconchados** no se incluyó: no se encontró una fuente cartográfica o
documental confiable que permita ubicarla sin inventar datos.

El seed de aventura crea la «Ruta del Casco Histórico de Coro» con cinco paradas reales y es
idempotente. Sus paradas deben estar publicadas, visibles y no provisionales.

## Variables de entorno

Copia `.env.example` a `.env` y ajusta:

- `PORT`, `MONGODB_URI`, `CORS_ORIGIN`, `TRUST_PROXY`.
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`.
- `ACCESS_TOKEN_TTL_SECONDS`, `REFRESH_TOKEN_TTL_DAYS`, `BCRYPT_COST`.
- `REFRESH_COOKIE_NAME`, `COOKIE_SECURE`.
- `UPLOAD_DIR` para las imágenes públicas de POI (por defecto `uploads/images/`).
- `UPLOAD_PRIVATE_DIR` para avatares, fotos de check-in y evidencia (por defecto `uploads/documents/`).
- `UPLOAD_MAX_IMAGE_BYTES` para el límite de carga.

El arranque falla si `UPLOAD_PRIVATE_DIR` queda dentro de `UPLOAD_DIR` o si `UPLOAD_DIR`
contiene una carpeta `documents/`. Así el estático de `/api/uploads` nunca expone evidencia
ni datos privados.
- `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` para `create-admin`.

No se incluyen secretos reales en el repositorio. `.env` está ignorado por Git.

## Pruebas

`npm test` ejecuta las pruebas de ubicaciones, autenticación, administración de POI, perfil,
insignias, galería, seed, CoroAventura (aventuras, QR, check-in y progreso), roles,
conservación, evidencia privada, estructura del repositorio y separación de almacenamiento
público/privado con `node --test` y `supertest`, usando bases de datos
locales de prueba. Todas las suites y el E2E se ejecutan contra el replica set de
`127.0.0.1:27018`. Resultado de la última corrida: 256/256 el 2026-12-06.

La suite E2E permanente vive en `../frontend/e2e` y arranca esta API con
`scripts/e2eServer.js` sobre la base `falconsync_e2e` del replica set en `127.0.0.1:27018`.
