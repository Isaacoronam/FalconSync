# FalconSync

Plataforma digital para la promoción, gestión y seguimiento del patrimonio turístico de Coro, con mapa interactivo, catálogo de lugares, autenticación de usuarios, check-ins por geolocalización y panel administrativo.

## Visión general

FalconSync reúne dos capas complementarias:

- Frontend moderno en Angular para la experiencia pública y administrativa.
- Backend REST en Node.js + Express + MongoDB para la lógica de negocio, seguridad y persistencia.

El proyecto está orientado a digitalizar la experiencia turística de Falcón y centralizar la información patrimonial en una solución gestionable, escalable y verificable.

## Arquitectura

```mermaid
flowchart LR
    Usuario[Visitante / administrador] --> Frontend[Angular + Leaflet]
    Frontend --> API[Express + JWT]
    API --> MongoDB[(MongoDB)]
    API --> Storage[Uploads locales]
    Admin[Panel administrativo] --> Frontend
    Public[Catálogo público] --> Frontend
```

## Funcionalidades principales

- Identidad visual Chivito: logo circular, fondo de Médanos y guía conversacional
- Catálogo público de lugares y puntos de interés (POI)
- Mapa interactivo con filtro por categoría
- Autenticación con JWT y cookies de refresco
- Verificación de correo antes de activar la cuenta
- Términos, Privacidad, Cookies y Reembolsos versionados, con aceptación separada
- Evidencia de consentimiento con hash, IP, agente, ancla diaria de Merkle y exportación administrativa
- Minimización de datos: sin RIF, cédula, teléfono ni domicilio; check-in redondeado y EXIF eliminado
- Roles de usuario, historiador, inspector y administrador
- Gestión administrativa de POI, estados y validaciones
- Flujo de conservación: reportes, inspecciones, hallazgos, intervenciones y cierre
- Mesa editorial del historiador: propuestas de contenido, revisión por pares y actualización auditada de fichas
- Reportes histórico-documentales del historiador: cola propia, revisión por pares y corrección mediante propuesta editorial
- Reportes con destino único (activo o POI), adjuntos de imágenes/PDF y borrado lógico moderado por admin
- Notificaciones en tiempo real con Socket.IO, aviso persistido y correo a inspectores y admins
- Evidencia privada con hash, autorización por recurso y acceso auditado
- Visitas 360° con visor WebGL propio, hotspots, fallback y curaduría exclusiva de admin
- Catálogo patrimonial de solo lectura, cargado por seed oficial; sin alta libre desde la web
- Edición técnica versionada de activos patrimoniales: motivo, snapshot y auditoría; el alta sigue por seed/importación
- Check-in por lugar con QR estable, reimprimible y geocerca
- Celebración de check-in con Chivito y medallones de insignia por categoría
- Perfil privado con avatar y galería de fotos
- Insignias por visita y métricas de actividad
- Auditoría de cambios y soporte para imágenes locales
- Chivito, guía patrimonial personal con respuestas citadas (RAG semántico local), saludos venezolanos, abstención honesta y sugerencias; Chivito técnico activo para historiador, inspector y admin con `assistant.inspection`
- Canal de Telegram vía MCP: acceso desde el chat de `/guia` y `/tecnico`, guía y recorridos públicos; reportes de conservación con cuenta vinculada por código o deep link y avisos de cambio de estado
- Suite E2E con Playwright para validación continua

## Stack tecnológico

| Componente | Tecnología |
|---|---|
| Frontend | Angular 22 |
| Mapa | Leaflet 1.9.4 |
| Backend | Node.js + Express 5 |
| Base de datos | MongoDB 9 |
| Tiempo real | Socket.IO 4 |
| Autenticación | JWT + cookies HttpOnly |
| Seguridad | bcryptjs, rate limiting, helmet |
| Testing | Node test runner + Playwright |
| Build | Angular CLI |

## Estructura del repositorio

La estructura obligatoria está descrita en [`AGENTS.md`](AGENTS.md) y registrada como decisión en [`memory/architecture_decisions.md`](./memory/architecture_decisions.md).

```text
prj14-FalconSync/
├── AGENTS.md                 # Normas de ejecución y organización
├── MEMORY.md                 # Identidad, reglas y mapa de memoria
├── opencode.json             # Configuración de OpenCode
├── context/                  # Reglas de negocio y contratos HTTP
├── memory/                   # Registro oficial, bitácora y protocolo
├── infra-docs/               # Documentación canónica e infraestructura
│   ├── README.md
│   ├── SISTEMA.md ... RAG.md # Documentos canónicos
│   ├── ADR/                  # Decisiones arquitectónicas
│   ├── anexos/               # Detalle técnico de apoyo
│   ├── evidencia/            # Evaluaciones y pentesting
│   ├── archivo/              # Documentos históricos
│   ├── infra/                # Nginx, PM2, deploy y env
│   ├── manuales/             # Manuales PDF
│   └── logos/                # Copias de distribución
├── rag-context/              # Índice del contexto RAG
├── skills/                   # Índice de skills locales
├── projects/
│   ├── backend/              # API Express y MongoDB
│   ├── frontend/             # SPA Angular
│   └── mobile/               # Esqueleto de la app de campo; no compilable
├── .github/workflows/        # CI de validación
├── .opencode/                # Agentes, skills y conocimiento de OpenCode
├── README.md
├── CONTRIBUTING.md
└── package.json
```

Las excepciones y la justificación de la estructura están en `memory/architecture_decisions.md`.

## Requisitos previos

Antes de iniciar el proyecto asegúrate de tener instalado:

- Node.js 26.13.0 o superior
- MongoDB 9.0.4 local o equivalente
- Git
- Un navegador moderno para pruebas locales

Para desarrollo completo, MongoDB debe correr como replica set de un nodo en `27018`.
En este equipo la instancia corre como servicio de Windows `FalconSyncMongoDB` (inicio
automático, cuenta `LocalSystem`), sin consola visible, con configuración en
`%LOCALAPPDATA%\FalconSync\mongod-27018.cfg` y `dbpath` en
`%LOCALAPPDATA%\FalconSync\mongo-data`. El acceso directo anterior se retiró del inicio y
quedó respaldado en `%LOCALAPPDATA%\FalconSync\backups\2026-12-07-pre-servicio\`.

```powershell
Get-Service FalconSyncMongoDB
Start-Service FalconSyncMongoDB   # requiere elevación
Stop-Service FalconSyncMongoDB    # requiere elevación
```

Si el servicio no existe en otra máquina, se puede levantar el mismo replica set manualmente:

```powershell
& 'C:\Program Files\MongoDB\Server\9.0\bin\mongod.exe' `
  --dbpath "$env:LOCALAPPDATA\FalconSync\mongo-data" `
  --port 27018 --bind_ip 127.0.0.1 --replSet falconsyncTest `
  --logpath "$env:LOCALAPPDATA\FalconSync\logs\mongod-27018.log" --logappend
```

La primera vez hay que iniciar el replica set:

```powershell
mongosh "mongodb://127.0.0.1:27018/?directConnection=true" --quiet `
  --eval "try { rs.status().ok } catch (e) { rs.initiate({_id:'falconsyncTest',members:[{_id:0,host:'127.0.0.1:27018'}]}).ok }"
```

Si MongoDB se detiene con la API en marcha, la API sigue en línea: `/api/health` responde
503 `degraded` y las rutas con datos responden 503 `DATABASE_UNAVAILABLE` en milisegundos.
Al volver MongoDB, Mongoose reconecta sin reiniciar la API. Si la API arranca sin MongoDB,
reintenta la conexión con retroceso de 2 s a 30 s.

El puerto `27017` pertenece al servicio de Windows `MongoDB`, que no forma parte de
FalconSync: la aplicación y todas las suites usan `27018`. Desde el 2026-12-06 el servicio
está detenido y en inicio manual; sus datos se conservan. Más detalles en
[`memory/error_solutions.md`](./memory/error_solutions.md).

## Instalación rápida

### 1. Clonar el repositorio

```bash
git clone https://github.com/Isaacoronam/FalconSync.git
cd FalconSync
```

### 2. Instalar dependencias del backend

```bash
npm install --prefix projects/backend
```

### 3. Instalar dependencias del frontend

```bash
npm install --prefix projects/frontend
```

### 4. Configurar variables de entorno

Crea un archivo `.env` dentro de `projects/backend/` con la estructura del ejemplo:

```env
NODE_ENV=development
PORT=3000
# Desarrollo completo: replica set de un nodo en 27018.
# 27017 no forma parte de FalconSync; está detenido y en inicio manual.
MONGODB_URI=mongodb://127.0.0.1:27018/falconsync?replicaSet=falconsyncTest
CORS_ORIGIN=http://localhost:4200
TRUST_PROXY=false

JWT_ACCESS_SECRET=tu_secreto_de_acceso
JWT_REFRESH_SECRET=tu_secreto_de_refresco
ACCESS_TOKEN_TTL_SECONDS=900
REFRESH_TOKEN_TTL_DAYS=7
BCRYPT_COST=12
REFRESH_COOKIE_NAME=falconsync_refresh
COOKIE_SECURE=false

# Enlace de verificación y correo de desarrollo.
PUBLIC_WEB_URL=http://localhost:4200
MAIL_TRANSPORT=outbox
MAIL_FROM="FalconSync <falconsyncgroup@gmail.com>"
MAIL_REPLY_TO=falconsyncgroup@gmail.com

UPLOAD_DIR=./uploads/images
UPLOAD_PRIVATE_DIR=./uploads/documents
UPLOAD_MAX_IMAGE_BYTES=5242880

ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=cambia-esta-clave
ADMIN_NAME=Administrador FalconSync
```

Puedes usar el archivo base `projects/backend/.env.example` como referencia.

La aplicación completa se desarrolla contra el replica set de un nodo en
`mongodb://127.0.0.1:27018/falconsync?replicaSet=falconsyncTest`, porque la guía RAG,
conservación y evidencia usan transacciones. Todas las suites de backend y el E2E usan
esa misma instancia; `127.0.0.1:27017` no forma parte de FalconSync.

La guía no se enciende solo con `RAG_TOURIST_ENABLED=true`: el corpus debe estar ingerido
en esa misma base. Después de arrancar el backend, comprueba:

```bash
curl http://localhost:3000/api/assistant/status
```

`tourist.available` debe ser `true`. Si es `false`, el backend está viendo una base sin
corpus elegible o el replica set no está levantado.

## Ejecución local

### Backend

```bash
npm --prefix projects/backend run dev
```

El backend queda disponible en:

- http://localhost:3000
- Socket.IO en `http://localhost:3000/socket.io`

### Frontend

```bash
npm --prefix projects/frontend run start
```

El frontend queda disponible en:

- http://localhost:4200

El proxy de desarrollo reenvía `/api` y `/socket.io` al backend. Si cambias el puerto del
backend, actualiza `projects/frontend/proxy.conf.json`.

### Bot de Telegram

```bash
npm run telegram:start
```

El bot es un proceso aparte: `npm run dev` levanta solo la API. En este equipo lo inicia
automáticamente al iniciar sesión la tarea programada `FalconSync Telegram`, mediante
`%LOCALAPPDATA%\FalconSync\start-telegram.vbs`, sin ventana. El MCP se lanza como proceso
hijo cuando se usa una herramienta y no abre puertos. Los logs quedan en
`projects/backend/logs/telegram-out.log` y `telegram-error.log`.

## Scripts útiles

Desde la raíz del proyecto puedes ejecutar:

```bash
npm run test:backend
npm run test:frontend
npm run build
npm run e2e
npm run verify
```

El E2E usa por defecto la base `falconsync_e2e` en el replica set local
`mongodb://127.0.0.1:27018` (`replicaSet=falconsyncTest`), porque conservación y
evidencia requieren transacciones. Puedes sobrescribirlo con `E2E_MONGODB_URI`.

Para ejecutar la guía con el corpus RAG real (incluye las pruebas del chatbot que se
omiten en el modo rápido) usa:

```bash
npm run e2e:rag
npm run verify:rag
```

`e2e:rag` fija `RAG_TOURIST_ENABLED=true`, ingiere el corpus activo —S-036 (catálogo),
S-037 (FAQ), S-039 (investigación) y las fuentes externas— y ejecuta las pruebas de los 25
lugares. El modo por defecto sigue sin corpus para mantener `verify` rápido y determinista.

Para regenerar las fichas de investigación de los POI:

```bash
npm --prefix projects/backend run rag:apply-poi
```

El workflow de CI (`.github/workflows/ci.yml`) se ejecuta en push y PR a `develop`, `main` y
`master`, inicia un replica set de MongoDB y reproduce las auditorías, pruebas, build y E2E.
La ejecución remota requiere publicar la rama o el PR; hasta entonces se considera
reproducible en local, no CI remoto verde.

También están disponibles tareas específicas para sembrar datos, publicar POI y generar QR:

```bash
npm run seed
npm run seed:assets
npm run seed:assets:verify
npm run seed:sync
npm run publish:pois
npm run qr:generate
npm run seed:adventures
npm run seed:legal
npm run legal:anchor
npm run legal:purge
npm run audit:images
```

`npm run qr:generate` es una simulación. Con `--apply` genera o reimprime el QR estable sin
invalidar las copias existentes; con `--force` (o `--rotate`) invalida el QR vigente y genera
la siguiente versión. El QR de un lugar no caduca por tiempo. Los QR generados en desarrollo
usan el secreto de ese entorno: genera los definitivos en el servidor de producción.

`npm run seed` carga los POI y aplica `patrimonialStatus` según `CORPUS-POI.md`.
`npm run seed:assets` crea los 10 activos patrimoniales iniciales enlazados a sus POI y
requiere un administrador activo; puedes indicar otro actor con
`node seeders/seedHeritageAssets.js --created-by=<correo>`.

## Documentación y memoria

La documentación activa vive en [`infra-docs/`](infra-docs/README.md). Los documentos
canónicos son:

- [`SISTEMA.md`](infra-docs/SISTEMA.md) — qué es, alcance, stack y estado actual.
- [`REQUISITOS.md`](infra-docs/REQUISITOS.md) — reglas, actores, historias, RF y RNF.
- [`ARQUITECTURA.md`](infra-docs/ARQUITECTURA.md) — componentes, datos, API y despliegue.
- [`PRODUCTO.md`](infra-docs/PRODUCTO.md) — funcionalidad y UX.
- [`OPERACION.md`](infra-docs/OPERACION.md) — entornos, SLO, backups y runbook.
- [`SEGURIDAD.md`](infra-docs/SEGURIDAD.md) — amenazas, RBAC, legal y derechos.
- [`RAG.md`](infra-docs/RAG.md) — asistentes, fuentes y evaluación.
- [`ADR/`](infra-docs/ADR/README.md) — decisiones arquitectónicas.

Otros puntos de entrada:

- [`MEMORY.md`](MEMORY.md) — identidad, reglas contractuales y mapa de memoria.
- [`memory/prj14-FalconSync.md`](memory/prj14-FalconSync.md) — bitácora del proyecto.
- [`infra-docs/infra/`](infra-docs/infra/) — Nginx, PM2, despliegue y entorno.
- [`infra-docs/openapi.yaml`](infra-docs/openapi.yaml) — contrato HTTP con estado por operación.
- [`infra-docs/anexos/`](infra-docs/anexos/) — detalle técnico de apoyo.
- [`infra-docs/archivo/`](infra-docs/archivo/) — documentos históricos con nota de reemplazo.
- [`CONTRIBUTING.md`](CONTRIBUTING.md) — normas de contribución y flujo de trabajo.

## Contribución

Toda contribución debe seguir el flujo de trabajo publicado en [CONTRIBUTING.md](CONTRIBUTING.md). Antes de abrir un pull request, revisa el estándar de ramas, conventional commits y checklist de validación.

## Licencia

Este proyecto se desarrolla con fines de aprendizaje, prototipado y entrega académica.

El proyecto fue dirigido por el Ing. Leonel Cordova y su equipo de trabajo (FALCONSYNC GROUP):
    - Isaac Martinez
    - Luis Romero
    -Ángel Villanueva
    -Ángel Delmoral
