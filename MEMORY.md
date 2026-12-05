# MEMORY.md — Índice maestro de FalconSync

Este archivo es el punto de entrada de la memoria del proyecto. Cualquier agente debe
leerlo antes de modificar código o documentación. El detalle vive en `memory/` y en la
memoria de cada ámbito; aquí solo se indexa y se fija la identidad del proyecto.

## Identidad del proyecto

| Campo | Valor |
|---|---|
| Nombre de entrega | `prj14-FalconSync` |
| Proyecto en el catálogo del profesor | `prj14-coro-360` |
| Producto | FalconSync |
| Puerto de producción | `18514` |
| Base de datos del catálogo | `db_prj14_coro360` |
| Base solicitada | `db_prj14_falconsync` (pendiente de aprobación) |
| Subdominio del catálogo | `coro-360.atd-latam.com` |
| Subdominio solicitado | `falconsync.atd-latam.com` (pendiente de aprobación) |
| Servidor institucional | `testing.atd-latam.com` |

El catálogo oficial sigue usando `prj14-coro-360`, `db_prj14_coro360` y
`coro-360.atd-latam.com`. FalconSync es la marca del producto y `prj14-FalconSync` es el
nombre de entrega. El cambio de base y subdominio se solicitó al profesor; no se aplica
en caliente ni se declara aprobado hasta tener confirmación.

## Las cinco reglas contractuales

Estas son las reglas del `AGENTS.pdf` §6.1. Son obligatorias para cada proyecto.

| # | Regla | Estado en FalconSync |
|---|---|---|
| 1 | Backend Node.js 26 ESM, Express 5, MongoDB y Zod. | Cumple. Node 26.13, Express 5, Mongoose y Zod 4. |
| 2 | Frontend Angular 22 Standalone + Signals; prohibido NgModule. | Parcial. Angular 21.2.26 con Standalone y Signals; falta actualizar a 22. |
| 3 | Móvil Kotlin nativo con MVVM, Retrofit y GPS. | No implementado. `projects/mobile/` es un esqueleto no compilable. |
| 4 | Preservación quirúrgica: no sobrescribir controladores funcionales al corregir un bug. | Vigente. Los cambios se hacen por edición dirigida. |
| 5 | Memoria obligatoria: todo error superado se registra antes de cerrar el sprint. | Implementada con este sistema de memoria federada. |

Las «5 reglas duras» de gobernanza del monorepo que menciona el material de Semana 5-6 no
están transcritas en los PDF disponibles. No se inventan. Cuando el profesor las comparta,
se incorporan a este archivo.

## Mapa de memoria

| Necesidad | Archivo |
|---|---|
| Protocolo, plantillas y propiedad de la memoria | [`memory/README.md`](./memory/README.md) |
| Bitácora cronológica del proyecto | [`memory/prj14-FalconSync.md`](./memory/prj14-FalconSync.md) |
| Decisiones globales | [`memory/architecture_decisions.md`](./memory/architecture_decisions.md) |
| Errores y soluciones globales | [`memory/error_solutions.md`](./memory/error_solutions.md) |
| Memoria del backend | [`projects/backend/memory/README.md`](./projects/backend/memory/README.md) |
| Memoria del frontend | [`projects/frontend/memory/README.md`](./projects/frontend/memory/README.md) |
| Memoria del móvil | [`projects/mobile/memory/README.md`](./projects/mobile/memory/README.md) |
| Documentación del sistema | [`infra-docs/README.md`](./infra-docs/README.md) |
| Reglas de negocio y contratos | [`context/`](./context) |
| Decisiones arquitectónicas formales | [`infra-docs/ADR/`](./infra-docs/ADR) |

## Protocolo de escritura

1. **Antes de trabajar:** leer este archivo, el `AGENTS.md` del ámbito y su `memory/README.md`.
2. **Decisión técnica:** se escribe completa en la memoria del ámbito y se añade una línea
   con enlace en `memory/architecture_decisions.md`. Si es una decisión formal, se crea un
   ADR en `infra-docs/ADR/`.
3. **Error superado:** se registra síntoma, causa, solución y verificación en la memoria del
   ámbito, y una línea con enlace en `memory/error_solutions.md`.
4. **Hito o entrega:** se anota en `memory/prj14-FalconSync.md` con fecha, hecho y enlaces.
5. **Secretos:** nunca se escriben tokens, contraseñas ni valores de `.env` en la memoria.

La memoria raíz es el registro oficial que exige el profesor; la memoria local conserva el
detalle técnico. No se duplica el texto completo en ambos niveles.
