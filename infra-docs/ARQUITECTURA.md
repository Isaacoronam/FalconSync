# ARQUITECTURA.md — FalconSync

## 1. Vista de contenedores

```mermaid
flowchart TB
    subgraph Cliente
        SPA[Angular 22 SPA]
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
| `api/content/` | Mesa editorial del historiador: propuestas, revisión y publicación de fichas. |
| `api/heritage-assets/` | Catálogo público y edición técnica versionada de activos. |
| `api/historical-reports/` | Reportes histórico-documentales: cola propia, revisión y vínculo con propuestas. |
| `api/evidence/` | Evidencia privada, hash, acceso autorizado y auditoría. |
| `api/panoramas/` | Visitas 360°, originales privados y derivados públicos. |
| `api/assistant/` | Consultas RAG turísticas y técnicas. |
| `api/channels/` | Vinculación de Telegram y reportes desde el canal. |
| `api/sources/` | Registro y consulta de fuentes RAG. |
| `api/realtime/` | Ticket Socket.IO y notificaciones persistentes del usuario. |
| `api/uploads/` | Imágenes públicas de POI. |

Capas transversales:

- `databases/db.js` y `databases/models/`: conexión y modelos Mongoose.
- `microservices/`: servicios de negocio, evidencia, RAG, Telegram, MCP, tiempo real,
  `historicalReportService.js` para la cola documental y `heritageAssetService.js` para la
  edición versionada de activos.
- `middlewares/`: autenticación, errores, origen, límites y carga de archivos.
- `helpers/`: configuración, geografía, validación y errores HTTP.
- `bin/server.js` y `bin/telegramBot.js`: procesos de arranque.
- `scripts/` y `seeders/`: tareas de operación y datos.

## 3. Frontend

- SPA Angular 22 con Standalone y Signals; sin NgModule.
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
| `Notification` | Aviso persistido por usuario, emitido después del commit. |
| `SourceDocument` / `SourceChunk` | Fuentes y fragmentos del RAG. |
| `Conversation` / `Message` | Conversaciones turísticas y técnicas. |
| `Panorama` | Escena 360°, derechos, hotspots y derivados. |
| `ContentProposal` | Propuesta editorial con snapshot, revisión por pares y aplicación auditada. |
| `Adventure`, `AdventureStop`, `CheckIn`, `UserAchievement` | Legado de recorridos y check-in. |
| `ChannelLink`, `ChannelLinkCode`, `TelegramUpdate` | Vinculación y trazabilidad de Telegram. |

Reglas estructurales:

- `Location` 1:0..1 `HeritageAsset`; el enlace vive en `HeritageAsset.locationId`.
- `Report` 1:0..1 `Inspection`; `inspectionId` es único sparse.
- `Inspection` 1:N `Finding` embebido, máximo 50.
- `Inspection` 1:N `Intervention`; `Intervention` N:M `Finding`.
- `Evidence` es polimórfica por `ownerType` + `ownerId`.
- `Location.conservationStatus` es una proyección derivada, no la fuente de verdad.
- `Location` 1:N `ContentProposal`; solo una propuesta aprobada aplica sus campos editoriales.
- `SourceDocument` 1:N `SourceChunk`.

El diccionario completo, estados, índices e invariantes está en
[`anexos/MODELO-DATOS.md`](anexos/MODELO-DATOS.md). Los flujos están en
[`anexos/CASOS-USO.md`](anexos/CASOS-USO.md).

## 5. Contrato HTTP

- `openapi.yaml` contiene **59 paths y 67 operaciones**: **65 implementadas** y **2
  planificadas**.
- Operaciones planificadas: `GET /heritage-assets/{id}` y `PATCH
  /inspections/{id}/findings/{findingId}`.
- El contrato no cubre toda la API: autenticación, POI, perfil, check-in y administración de
  POI se documentan en [`anexos/`](anexos/) y en el código.
- La autoridad final de las rutas es `projects/backend/api/`; OpenAPI es el contrato escrito
  con estado por operación.

## 6. Eventos de tiempo real

Socket.IO está implementado para notificaciones de reportes y cambios de estado. El ticket
de 60 s se emite en `POST /api/realtime/ticket`, el handshake lo recibe en `auth.token` y el
servidor decide las salas `user:<id>` y `role:<role>`. La notificación se persiste antes de
emitirse y el cliente recupera el historial por cursor. El detalle del diseño y su
implementación están en [`ADR/ADR-004-tiempo-real.md`](ADR/ADR-004-tiempo-real.md).

La API usa HTTP y RAG; el chat de Chivito no usa WebSocket.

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
- ADR-004: Socket.IO y notificaciones (implementado para reportes).
- ADR-005: RAG con fuentes verificadas, citas y abstención.
- ADR-006: visita 360° con derechos y fallback.
- ADR-008: identidad Chivito.
- ADR-009: Telegram vía MCP.
- ADR-010: consentimiento legal demostrable.
- ADR-011: fuentes bajo demanda y contexto temporal.
- ADR-012: curaduría 360° exclusiva de admin y catálogo patrimonial de solo lectura.
- ADR-013: mesa editorial del historiador con revisión por pares.
- ADR-014: reportes histórico-documentales del historiador.
- ADR-015: edición técnica versionada de activos patrimoniales.

## 10. Brechas y límites

- Notificaciones específicas de inspección: pendientes.
- Reapertura de reportes documentales resueltos y SLA automático de la cola documental:
  pendientes.
- Rollback de versiones de activos y archivo lógico desde la UI: pendientes.
- Antimalware, cuarentena y retención de evidencia: pendientes.
- Hosting, TLS, backups y monitoreo de producción: no provisionados.
- App Android: solo esqueleto.
- CI remoto: no verificado.
- OpenAPI no cubre auth, POI, perfil, check-in ni administración.
