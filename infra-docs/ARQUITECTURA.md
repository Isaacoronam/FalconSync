# ARQUITECTURA.md — FalconSync

## 1. Vista de contenedores

```mermaid
flowchart TB
    subgraph Cliente
        SPA[Angular 21 SPA]
    end
    subgraph Servidor
        NG[Nginx: TLS, estáticos, proxy]
        API[Express 5 API]
        PM2[PM2: API y bot]
    end
    subgraph Datos
        DB[(MongoDB 9)]
        FS[Uploads locales]
    end
    subgraph Servicios
        RAG[Embeddings + recuperación local]
        TG[Telegram Bot + MCP]
        SMTP[SMTP / outbox]
    end
    SPA --> NG --> API
    API --> DB
    API --> FS
    API --> RAG --> DB
    API --> TG
    API --> SMTP
    PM2 --> API
    PM2 --> TG
```

El proyecto es un **monolito modular**: `microservices/` es la capa de servicios de negocio,
no procesos independientes. La API y el bot de Telegram son procesos separados; el bot no se
inicia con `npm run dev`.

## 2. Backend

| Módulo | Responsabilidad |
|---|---|
| `api/auth/` | Registro, verificación, login, refresh, logout, consentimiento y contraseña. |
| `api/users/` | Perfil privado, avatar, fotos de check-in e insignias. |
| `api/locations/` | Catálogo público de POI, filtros, cercanía y ficha. |
| `api/admin/` | POI, imágenes, usuarios, roles, auditoría, aventuras y QR. |
| `api/adventures/` | Rutas heredadas y progreso; la UI turística fue retirada. |
| `api/check-ins/` | Check-in por QR y geocerca. |
| `api/conservation/` | Activos, reportes, inspecciones, hallazgos e intervenciones. |
| `api/evidence/` | Evidencia privada, hash, acceso autorizado y auditoría. |
| `api/panoramas/` | Visitas 360°, originales privados y derivados públicos. |
| `api/assistant/` | Consultas RAG turísticas y técnicas. |
| `api/channels/` | Vinculación de Telegram y reportes desde el canal. |
| `api/sources/` | Registro y consulta de fuentes RAG. |
| `api/uploads/` | Imágenes públicas de POI. |

Capas transversales:

- `databases/db.js` y `databases/models/`: conexión y modelos Mongoose.
- `microservices/`: servicios de negocio, evidencia, RAG, Telegram y MCP.
- `middlewares/`: autenticación, errores, origen, límites y carga de archivos.
- `helpers/`: configuración, geografía, validación y errores HTTP.
- `bin/server.js` y `bin/telegramBot.js`: procesos de arranque.
- `scripts/` y `seeders/`: tareas de operación y datos.

## 3. Frontend

- SPA Angular 21 con Standalone y Signals; sin NgModule.
- `pages/` contiene las vistas enrutadas; `components/`, `services/` y `models/` mantienen la
  separación existente.
- Leaflet para el mapa, limitado al rectángulo de Falcón.
- Visor 360° propio con WebGL, hotspots, fallback estático y navegación por teclado.
- Sesión: access token en memoria; refresh en cookie HttpOnly.
- La autorización real está en el backend; los guards solo mejoran la experiencia.

## 4. Modelo de datos

Entidades principales:

| Entidad | Rol |
|---|---|
| `User` | Cuenta, rol, estado, perfil y `tokenVersion`. |
| `Location` | POI turístico, ficha editorial, coordenadas, imágenes y QR. |
| `HeritageAsset` | Activo patrimonial inspeccionable; enlace opcional a un POI. |
| `Report` | Aviso del personal; no es diagnóstico. |
| `Inspection` | Actuación con estados, responsable y hallazgos embebidos. |
| `Intervention` | Obra o acción de conservación; requiere verificación. |
| `Evidence` | Archivo privado con hash, autor, fecha y acceso auditado. |
| `DomainEvent` | Evento inmutable de transición. |
| `Notification` | Objetivo de tiempo real; no implementado. |
| `SourceDocument` / `SourceChunk` | Fuentes y fragmentos del RAG. |
| `Conversation` / `Message` | Conversaciones turísticas y técnicas. |
| `Panorama` | Escena 360°, derechos, hotspots y derivados. |
| `Adventure`, `AdventureStop`, `CheckIn`, `UserAchievement` | Legado de recorridos y check-in. |
| `ChannelLink`, `ChannelLinkCode`, `TelegramUpdate` | Vinculación y trazabilidad de Telegram. |

Reglas estructurales:

- `Location` 1:0..1 `HeritageAsset`; el enlace vive en `HeritageAsset.locationId`.
- `Report` 1:0..1 `Inspection`; `inspectionId` es único sparse.
- `Inspection` 1:N `Finding` embebido, máximo 50.
- `Inspection` 1:N `Intervention`; `Intervention` N:M `Finding`.
- `Evidence` es polimórfica por `ownerType` + `ownerId`.
- `Location.conservationStatus` es una proyección derivada, no la fuente de verdad.
- `SourceDocument` 1:N `SourceChunk`.

El diccionario completo, estados, índices e invariantes está en
[`anexos/MODELO-DATOS.md`](anexos/MODELO-DATOS.md). Los flujos están en
[`anexos/CASOS-USO.md`](anexos/CASOS-USO.md).

## 5. Contrato HTTP

- `openapi.yaml` contiene **49 paths y 56 operaciones**: **50 implementadas** y **6
  planificadas**.
- Operaciones planificadas: `GET/PATCH /heritage-assets/{id}`, `PATCH
  /inspections/{id}/findings/{findingId}`, `GET /notifications`, `POST
  /notifications/{id}/read` y `POST /realtime/ticket`.
- El contrato no cubre toda la API: autenticación, POI, perfil, check-in y administración de
  POI se documentan en [`anexos/`](anexos/) y en el código.
- La autoridad final de las rutas es `projects/backend/api/`; OpenAPI es el contrato escrito
  con estado por operación.

## 6. Eventos de tiempo real

Socket.IO **no está implementado**. No hay dependencia `socket.io`, no existe modelo
`Notification` ni rutas `realtime`. El diseño de ticket de 60 s, salas decididas por el
servidor, cursor, `ack` y reconexión está en
[`archivo/EVENTOS-TIEMPO-REAL.md`](archivo/EVENTOS-TIEMPO-REAL.md) y en el ADR-004.

Es una brecha de implementación frente a D-02 y los requisitos, no una duda de alcance. La
API actual usa HTTP y RAG; el chat de Chivito no usa WebSocket.

## 7. Integraciones

| Integración | Estado |
|---|---|
| Telegram Bot + MCP | MVP implementado; polling por defecto; fotos desactivadas. |
| SMTP / outbox | Implementado; en producción se exige SMTP real. |
| OpenStreetMap | Implementado para teselas del mapa. |
| RAG local | Implementado con embeddings locales; sin proveedor externo. |
| Búsqueda externa en vivo | Diferida a v1.1 (RF-60). |
| App Android | Esqueleto no compilable. |

## 8. Despliegue

```text
Internet
  └── Nginx :443  (falconsync.atd-latam.com — pendiente de aprobación)
        ├── /            → build Angular
        └── /api/        → 127.0.0.1:18514 (Express)
                             └── MongoDB
        PM2: prj14-falconsync-api y prj14-falconsync-telegram
```

- La configuración de Nginx está en [`infra/nginx/falconsync.conf`](infra/nginx/falconsync.conf).
- La configuración de PM2 está en [`infra/pm2/ecosystem.config.cjs`](infra/pm2/ecosystem.config.cjs).
- El despliegue está en [`infra/deploy/deploy.sh`](infra/deploy/deploy.sh).
- Las variables de producción, sin secretos, están en
  [`infra/env/production.env.example`](infra/env/production.env.example).
- La validación real (`nginx -t`, `pm2 startOrReload`) se hace en el servidor institucional.

## 9. Decisiones arquitectónicas

El índice completo está en [`ADR/README.md`](ADR/README.md). Las decisiones que más afectan
al código son:

- ADR-001: separación POI / activo / reporte / inspección / hallazgo / intervención.
- ADR-002: roles por capacidades.
- ADR-003: evidencia privada y auditoría.
- ADR-004: Socket.IO y notificaciones (diseño, no implementado).
- ADR-005: RAG con fuentes verificadas, citas y abstención.
- ADR-006: visita 360° con derechos y fallback.
- ADR-008: identidad Chivito.
- ADR-009: Telegram vía MCP.
- ADR-010: consentimiento legal demostrable.
- ADR-011: fuentes bajo demanda y contexto temporal.

## 10. Brechas y límites

- Socket.IO y notificaciones persistentes: no implementados.
- Antimalware, cuarentena y retención de evidencia: pendientes.
- Hosting, TLS, backups y monitoreo de producción: no provisionados.
- Angular 21.2.26 frente al estándar Angular 22.
- App Android: solo esqueleto.
- CI remoto: no verificado.
- OpenAPI no cubre auth, POI, perfil, check-in ni administración.
