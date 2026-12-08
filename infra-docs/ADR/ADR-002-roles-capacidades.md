# ADR-002 — Roles por capacidades y evolución del catálogo

| Campo | Valor |
|---|---|
| Estado | Aceptada e implementada |
| Fecha | 2026-11-13 (actualizada 2026-11-28) |
| Decisores | Responsable del proyecto |
| Relacionados | [`../RBAC.md`](../anexos/RBAC.md), [`../REQUISITOS.md`](../REQUISITOS.md) |

## Contexto

El plan requiere separar historiador, inspector y administrador, y evitar que `admin`
inspeccione por defecto. La autorización debía evolucionar de comprobaciones por rol a
capacidades verificadas en el servidor, sin depender de los guards del frontend.

## Decisión

- Roles de producto: `user` (Turista), `historian`, `inspector`, `admin`.
- La autorización se implementa por capacidades en el servidor.
- El catálogo se consolida en cuatro roles; no se admiten valores fuera de él.
- El último admin activo no puede degradarse ni desactivarse; un admin no puede
  autodegradarse.
- Los cambios sensibles exigen reautenticación y auditoría.
- `break-glass` solo para admin, con motivo, aprobación, vigencia y evento.

## Consecuencias

- Hay que actualizar `User`, autenticación, administración, contadores, filtros, etiquetas,
  guards, pruebas y documentación.
- No se migra `RefreshSession`: el rol vive en `User`.
- El frontend oculta acciones por capacidad, pero el servidor vuelve a verificar.
- El enum de roles no admite valores fuera del catálogo.

### Estado de implementación (2026-11-28)

- Catálogo de cuatro roles implementado en el modelo, la API, la interfaz y las pruebas.
- La API administrativa cambia rol, estado y revoca sesiones con reautenticación,
  protecciones y auditoría obligatoria.
- La UI de gestión de cuentas está implementada; las capacidades por recurso siguen
  pendientes de las fases siguientes.

## Alternativas consideradas

- Crear `tourist` separado de `user`: se rechaza por duplicar identidad y permisos.
- Dar `inspector` a `admin`: se rechaza por romper la separación de funciones.
- Mantener un rol intermedio sin capacidades: se rechaza por ampliar el catálogo sin
  propósito operativo.

## Referencias

- Plan, sección 6.
- RBAC, secciones 1 a 8.
