# ADR-015 — Edición técnica versionada de activos patrimoniales

| Campo | Valor |
|---|---|
| Estado | Aceptada e implementada |
| Fecha | 2026-12-06 |
| Decisores | Responsable del proyecto |
| Relacionados | [`ADR-012`](./ADR-012-curaduria-360-admin.md), [`../anexos/RBAC.md`](../anexos/RBAC.md), [`../anexos/MODELO-DATOS.md`](../anexos/MODELO-DATOS.md), [`../PRODUCTO.md`](../PRODUCTO.md) |

## Contexto

El ADR-012 retiró `asset.manage` y el alta libre de activos patrimoniales. El catálogo se
carga con `seedHeritageAssets.js` o un importador oficial y queda de solo lectura en la web.
Sin embargo, una ficha técnica puede requerir correcciones verificables: un nombre, una
dirección, una clasificación UNESCO, un nivel de protección, una descripción, una fuente o una
coordenada. Esas correcciones no podían seguir dependiendo de editar el seed y volver a
desplegar.

La designación patrimonial no se inventa en la aplicación. Cualquier cambio debe conservar la
trazabilidad de quién lo hizo, cuándo, por qué y con qué estado anterior.

## Decisión

- `HeritageAsset` incorpora `version`, que inicia en 0 y se incrementa en cada edición
  exitosa. La versión se usa con `If-Match` para evitar sobrescrituras.
- Se crea `HeritageAssetVersion`, una colección append-only con el snapshot completo del
  activo después del cambio, los campos modificados, el motivo, el actor y la fecha.
- La edición se expone en `PATCH /api/heritage-assets/:id` y exige la capacidad `asset.edit`,
  exclusiva de `admin`. El inspector y el historiador reciben `403`; no editan el catálogo.
- Campos editables: `name`, `type`, `unescoStatus`, `protectionLevel`, `address`,
  `description`, `sourceRefs` y `geometry`. Son inmutables `code`, `locationId`, `status`,
  `notes`, `createdBy` y `version` (la administra el servicio).
- El motivo (`changeReason`) es obligatorio, tiene entre 10 y 500 caracteres y se guarda en
  la versión y en la auditoría.
- `geometry` acepta `Point` y `Polygon` con validación de rango y cierre de anillos. La UI
  edita coordenadas de `Point`; un `Polygon` se conserva desde el levantamiento oficial y no se
  modifica en esta pantalla.
- Un estado UNESCO `inscribed` o `buffer_zone` exige al menos una fuente verificable.
- La edición se ejecuta en una transacción: activo, versión y auditoría cambian juntos. Si la
  auditoría o la versión fallan, no se aplica el cambio. Requiere MongoDB como replica set.
- `GET /api/heritage-assets` y `GET /api/heritage-assets/:id` siguen siendo públicos para los
  activos vigentes. `GET /api/heritage-assets/:id/versions` exige `asset.edit` o `audit.read`.
- No se crea ni se archiva un activo desde la web. El alta sigue siendo por seed o importación
  oficial. No hay rollback automático ni edición de `notes` en esta fase.

## Consecuencias

- Aparecen `HeritageAssetVersion`, `api/heritage-assets/` y `heritageAssetService.js`.
- La SPA incorpora `/admin/activos` y `/admin/activos/:id/editar`, con formulario, motivo,
  versión e historial de snapshots.
- El seed asigna `version: 0` a los activos nuevos. Los activos existentes sin el campo se
  tratan como versión 0 y la primera edición crea la versión 1.
- La edición requiere replica set; el catálogo público no cambia de contrato salvo el nuevo
  campo `version` y el detalle por ID.
- Quedan pendientes el rollback controlado, el archivo lógico desde la UI y la edición de
  geometrías `Polygon`.
- La designación patrimonial sigue viniendo de una fuente oficial; la app solo corrige datos
  verificables y deja auditoría.

## Alternativas consideradas

- Restaurar `asset.manage` para crear y editar: se rechaza porque la creación no es una acción
  de usuario; la designación la dicta la autoridad competente.
- Editar sin versionado: se rechaza porque impediría reconstruir el estado anterior y auditar
  el cambio.
- Permitir que inspector o historiador editen el catálogo: se rechaza para mantener la
  gobernanza administrativa del inventario; el inspector registra hallazgos y el historiador
  reporta incidencias documentales.
- Embeber el historial dentro del activo: se rechaza porque el documento crecería sin límite y
  duplicaría el estado actual.
- Editar `code` o `locationId`: se rechaza en esta fase porque son identidad y vínculo
  estructural; un cambio así requiere una migración o un importador oficial.

## Referencias

- [`ADR-012`](./ADR-012-curaduria-360-admin.md) y D-33.
- `projects/backend/databases/models/HeritageAssetVersion.js`.
- `projects/backend/microservices/heritageAssetService.js`.
- `projects/backend/test/heritageAssets.test.js`.
- `projects/frontend/e2e/admin-assets.spec.ts`.
- D-36 en [`README.md`](./README.md).
