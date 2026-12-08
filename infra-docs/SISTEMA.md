# SISTEMA.md — FalconSync

## 1. Qué es

FalconSync es una plataforma web de turismo y conservación patrimonial de Falcón, con Coro
como centro operativo. Integra catálogo de puntos de interés (POI), mapa interactivo, fichas
editoriales, visitas 360°, guía conversacional con RAG, check-in por QR y geocerca, perfil
privado, canal de Telegram y un dominio interno de conservación.

No es solo un catálogo turístico. El sistema separa cuatro cosas que suelen confundirse:

- un **POI turístico** no es necesariamente un **activo patrimonial** inspeccionable;
- un **reporte** no es un diagnóstico;
- una **inspección** no es una intervención;
- un **estado de conservación** no se publica sin una inspección revisada y cerrada.

Esa separación es la decisión de dominio que sostiene el resto del producto.

## 2. Problema y público

| Público | Necesidad |
|---|---|
| Visitante | Descubrir Coro y Falcón, consultar lugares, recorrer 360° y preguntar a Chivito. |
| Turista registrado (`user`) | Guardar perfil, hacer check-in, ganar insignias y aportar evidencia a reportes abiertos. |
| Historiador (`historian`) | Mantener historia, fuentes y contenido editorial sin emitir diagnósticos técnicos ni curar 360°. |
| Inspector (`inspector`) | Triar reportes, inspeccionar activos existentes, registrar hallazgos, proponer intervenciones y cerrar con evidencia. |
| Administrador (`admin`) | Gestionar cuentas, roles, catálogo oficial, fuentes, curaduría 360° y auditoría sin inspeccionar por defecto. |
| Operador / soporte | Desplegar, respaldar, monitorear y recuperar el servicio. |

## 3. Alcance implementado

| Corte | Contenido | Estado |
|---|---|---|
| 0 | Identidad visual, mapa de Falcón, fondo de Médanos, Chivito | Implementado |
| 1 | Registro, verificación de correo, login, refresh rotativo, roles, panel mínimo | Implementado |
| 1.5 | Playwright, servidor E2E aislado y CI | Reproducido en local; CI remoto no verificado |
| 2 | Administración y CRUD de POI, publicación, imágenes, QR y auditoría | Implementado |
| 3 | Recorridos heredados, check-in por QR, geocerca e insignias por POI | Backend conservado; la UI de recorridos fue retirada |
| 5 | Perfil privado, avatar, insignias y galería de fotos | Implementado |
| 6 | Conservación, evidencia privada y UI de reportes/inspecciones | Implementado; antimalware y retención definitiva pendientes |
| 6.5 | Mesa editorial y reportes histórico-documentales del historiador | Implementado en `/contenido` y `/contenido/reportes` |
| 6.6 | Edición técnica versionada de activos patrimoniales | Implementado en `/admin/activos` |
| Extra | Telegram vía MCP, Chivito, 360°, consentimiento legal | Implementado con límites documentados |

### Estado actual verificable

- **Catálogo:** 25 POI publicados y 1 borrador fuera del catálogo en el seed; la cifra exacta
  de una base se comprueba con `npm --prefix projects/backend run seed:verify`.
- **360°:** 23 escenas publicadas; Plaza Bolívar y Teatro Armonía no tienen escena propia.
- **RAG:** 21 fuentes y 594 fragmentos en la base local al 2026-11-30, etiqueta
  `2026-11-30.3`. El asistente turístico está disponible si el corpus existe; el técnico sigue
  cerrado.
- **Último baseline completo registrado (2026-12-06):** 256/256 backend, 142/142 frontend,
  build correcto y 54 E2E aprobadas + 6 omitidas por diseño. Incluye la mesa editorial,
  los reportes histórico-documentales, la edición técnica versionada de activos,
  conservación y la curaduría 360° de admin.
- **CI remoto:** no se declara verde. El workflow está preparado y se reprodujo en local.
- **Pentesting:** el procedimiento existe, pero no se ejecutó por falta de herramientas y
  autorización.

Las cifras son históricas y fechadas. Para el estado actual se ejecuta `npm run verify` y se
consulta la memoria del proyecto.

## 4. Stack

| Componente | Tecnología |
|---|---|
| Frontend | Angular 22.3.2, Standalone y Signals; TypeScript 6.0.3; Leaflet 1.9.4 |
| Backend | Node.js 26.13, Express 5, ESM, Zod 4 |
| Base de datos | MongoDB 9, Mongoose |
| Autenticación | JWT de acceso + refresh en cookie HttpOnly |
| Seguridad | bcryptjs, helmet, rate limiting, autorización por capacidad |
| RAG | Embeddings locales `Xenova/paraphrase-multilingual-MiniLM-L12-v2`, recuperación y citas |
| Pruebas | `node:test` + Supertest; Vitest/Angular; Playwright |
| Despliegue | Nginx + PM2 + `deploy.sh` (configuración incluida, validación en servidor pendiente) |

El proyecto usa Angular 22.3.2 con las migraciones oficiales del CLI y TypeScript 6.0.3;
la actualización se validó con pruebas unitarias, build y E2E.

## 5. Arquitectura de alto nivel

```mermaid
flowchart LR
    U[Visitante / personal] --> SPA[Angular SPA]
    SPA --> NG[Nginx]
    NG --> API[Express 5]
    API --> DB[(MongoDB 9)]
    API --> UPL[Uploads locales]
    API --> RAG[Asistentes RAG]
    RAG --> DB
    API --> TG[Telegram + MCP]
    API --> MAIL[SMTP / outbox]
    SPA --> OSM[Teselas OpenStreetMap]
```

El detalle de componentes, módulos, datos, API y despliegue está en
[`ARQUITECTURA.md`](ARQUITECTURA.md). La operación está en [`OPERACION.md`](OPERACION.md).

## 6. Estructura del repositorio

```text
prj14-FalconSync/
├── AGENTS.md              # protocolo de agentes
├── MEMORY.md              # índice maestro de memoria
├── context/               # reglas de negocio y contratos HTTP
├── memory/                # registro oficial y bitácora
├── infra-docs/            # documentación e infraestructura
├── rag-context/           # índice del contexto RAG
├── projects/
│   ├── backend/           # API Express + MongoDB
│   ├── frontend/          # SPA Angular
│   └── mobile/            # esqueleto no compilable
└── .opencode/             # agentes, skills y conocimiento
```

## 7. Lo que no está implementado

- Notificaciones específicas de inspección; las de reportes, contenido y reportes
  documentales ya están implementadas.
- Reapertura de reportes documentales resueltos y SLA automático de la cola documental.
- Rollback de versiones de activos y archivo lógico desde la UI.
- App Android Kotlin: solo esqueleto de carpetas.
- Recuperación de contraseña, MFA, exportación de datos y cambio de correo.
- Antimalware para evidencia y retención definitiva.
- Hosting, dominio, TLS, backups y monitoreo de producción.
- Búsqueda externa en vivo del RAG (diferida a v1.1).
- Audio y contenido multilingüe (condicionales).

## 8. Identidad de despliegue

| Campo | Catálogo | Solicitado |
|---|---|---|
| Proyecto | `prj14-coro-360` | `prj14-FalconSync` |
| Base | `db_prj14_coro360` | `db_prj14_falconsync` |
| Subdominio | `coro-360.atd-latam.com` | `falconsync.atd-latam.com` |
| Puerto | `18514` | `18514` |

El cambio de base y subdominio está pendiente de aprobación del profesor. Hasta entonces, la
documentación muestra ambos valores y no se aplica en caliente.

## 9. Documentos relacionados

- [`REQUISITOS.md`](REQUISITOS.md) — reglas, historias y requisitos.
- [`ARQUITECTURA.md`](ARQUITECTURA.md) — vista técnica.
- [`PRODUCTO.md`](PRODUCTO.md) — funcionalidad y UX.
- [`OPERACION.md`](OPERACION.md) — entornos, SLO y runbook.
- [`SEGURIDAD.md`](SEGURIDAD.md) — amenazas, RBAC y legal.
- [`RAG.md`](RAG.md) — asistentes y corpus.
- [`memory/prj14-FalconSync.md`](../memory/prj14-FalconSync.md) — bitácora.
