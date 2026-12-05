# Bitácora — prj14-FalconSync

Registro cronológico del proyecto 14. No duplica decisiones ni errores técnicos: los
enlaza. La identidad completa y el protocolo están en [`MEMORY.md`](../MEMORY.md) y
[`README.md`](./README.md).

## Identidad

- **Entrega:** `prj14-FalconSync`.
- **Catálogo del profesor:** `prj14-coro-360`.
- **Producto:** FalconSync.
- **Puerto:** `18514`.
- **Base y subdominio:** `db_prj14_coro360` y `coro-360.atd-latam.com` en el catálogo;
  solicitados `db_prj14_falconsync` y `falconsync.atd-latam.com` (pendientes de aprobación).

## 2026-11-08 — Estado de los cortes 0 a 5

- Se documentó el estado implementado de identidad, geografía, catálogo, autenticación,
  administración, aventuras, perfil y visitas 360°.
- Fuente histórica: [`infra-docs/archivo/FALCONSYNC.md`](../infra-docs/archivo/FALCONSYNC.md).

## 2026-11-13 — Fase 0 y Fase 1 documental

- Se crearon requisitos, RBAC, fuentes RAG, seguridad, operación y ADR.
- Se añadieron modelo de datos, casos de uso, contrato OpenAPI, wireframes, 360° y eventos.

## 2026-11-23 — Guía turística V2

- Recuperación semántica local con preguntas curadas y resolución de POI.
- Evaluación v2: 59/59. Verificación registrada: 149 backend, 89 frontend y 21 E2E.

## 2026-11-24 — Guía turística V3

- Corpus ampliado a 14 fuentes y 131 fragmentos; preguntas compuestas y citas por parte.
- Evaluación v3: 125/125. Verificación registrada: 156 backend, 89 frontend y 21 E2E.

## 2026-11-25 — Identidad Chivito, legal y Telegram

- Se consolidó la identidad visual Chivito y la celebración de check-in.
- Se implementó consentimiento legal demostrable y verificación de correo.
- Se cerró el MVP del canal de Telegram vía MCP.

## 2026-11-26 — Guía V5 y ajustes de recuperación

- Se corrigieron falsos positivos léxicos, consultas compuestas y avisos de acceso.
- Evaluación v5: 146/146; verificación registrada: 187 backend.

## 2026-11-27 — Arranque del bot de Telegram

- Se añadieron scripts raíz `telegram:start`, `telegram:commands:set`,
  `telegram:webhook:set`, `telegram:webhook:delete` y `mcp:start`.
- El bot quedó documentado como proceso independiente de la API.

## 2026-11-28 — Corpus disponible en el replica set

- El backend quedó conectado al replica set de `27018` con corpus elegible.
- Verificación registrada: 214 backend, 130 frontend, build correcto y 50 E2E aprobadas
  más 6 omitidas por diseño.
- Detalle: [`projects/backend/memory/error_solutions.md`](../projects/backend/memory/error_solutions.md).

## 2026-11-30 — Contexto temporal de Chivito

- ADR-011: fuentes bajo demanda, retención turística de 24 horas y hasta 6 turnos.
- Detalle: [`../infra-docs/ADR/ADR-011-fuentes-chivito.md`](../infra-docs/ADR/ADR-011-fuentes-chivito.md).

## 2026-12-04 — Reorganización documental y memoria federada

- `docs/` pasa a `infra-docs/` y se compacta en documentos canónicos con anexos, evidencia
  y archivo histórico.
- Se crea `MEMORY.md`, la bitácora del proyecto y la memoria local por ámbito.
- Se prepara la casa de máquinas: Nginx, PM2, despliegue, entorno, manuales y logos.
- Se solicita al profesor el cambio de base de datos y subdominio; queda pendiente.
- Detalle: [`infra-docs/README.md`](../infra-docs/README.md).

## 2026-12-04 — Carga local verificada

- MongoDB `27018` en replica set y primario.
- Base `falconsync`: 25 POI visibles, 23 panoramas, 21 fuentes y 594 fragmentos.
- API `http://localhost:3000/api/health` responde 200; SPA `http://localhost:4200` responde 200.
- Consulta RAG a la Catedral responde con 2 citas.
- El backend se ejecuta con `npm start` para evitar los reinicios del watcher sobre
  `node_modules`; el frontend queda con `ng serve`.

## 2026-12-04 — Angular 22 validado

- Se actualizó la SPA a Angular 22.3.2, CLI/build 22.3.0 y TypeScript 6.0.3 con las
  migraciones oficiales, sin NgModule y sin `zone.js`.
- Verificación: 131/131 pruebas unitarias, build de producción correcto y 51 E2E aprobadas
  más 6 omitidas por diseño.
- Se corrigió el historial de conservación para exponer `eventId`; desapareció la advertencia
  NG0955 en los detalles de reporte e inspección.
- Detalle: [`projects/frontend/memory/architecture_decisions.md`](../projects/frontend/memory/architecture_decisions.md)
  y [`projects/backend/memory/error_solutions.md`](../projects/backend/memory/error_solutions.md).

## Pendientes abiertos

- Aprobación del profesor para `db_prj14_falconsync` y `falconsync.atd-latam.com`.
- Confirmación de las 5 reglas de gobernanza del monorepo.
- Socket.IO y notificaciones en tiempo real: diseño aprobado, implementación pendiente.
- App Android Kotlin: solo esqueleto, sin compilación.
- Contenido 360° real y cierre del flujo completo de conservación.
