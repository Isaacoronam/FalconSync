# ADR-012 — Curaduría 360° exclusiva de admin y catálogo patrimonial de solo lectura

| Campo | Valor |
|---|---|
| Estado | Aceptada e implementada |
| Fecha | 2026-12-05 |
| Decisores | Responsable del proyecto |
| Relacionados | [`ADR-006`](./ADR-006-visita-360.md), [`../anexos/RBAC.md`](../anexos/RBAC.md), [`../anexos/360.md`](../anexos/360.md), [`../PRODUCTO.md`](../PRODUCTO.md) |

## Contexto

La implementación anterior separaba la curaduría 360° en dos roles: administración creaba y
configuraba el panorama, y el historiador aprobaba y publicaba las visitas turísticas
(`panorama.publish`). Esa separación no está respaldada por el documento maestro del proyecto,
que asigna al historiador la curaduría de textos históricos y al inspector la supervisión de
alertas patrimoniales, sin otorgarle la curaduría 360°.

Además, la pantalla de inspecciones ofrecía un formulario “Nuevo activo patrimonial” que
permitía a inspector y admin crear un `HeritageAsset` con código, nombre, tipo y coordenadas.
La designación patrimonial no la otorga el sistema: la dicta la autoridad competente (UNESCO,
INPC, gobernación o alcaldía) y debe quedar respaldada por una fuente oficial.

## Decisión

- La curaduría 360° completa —crear, configurar, aprobar, publicar y archivar panoramas
  turísticos y de inspección— es exclusiva del rol `admin`.
- El historiador conserva su dominio editorial sobre fichas históricas, fuentes y textos,
  pero no accede a `/admin/panoramas` ni a la extinta `/curaduria/panoramas`.
- Se retiran `curatorGuard`, `canCuratePanoramas()` y la ruta `/curaduria/panoramas`.
  `panorama.publish` y `panorama.manage` quedan ambos en admin; la API sigue exigiendo
  derechos completos y deja auditoría.
- Se retira `CAP-19 asset.manage` y el `POST /api/heritage-assets`. El catálogo patrimonial
  se carga desde `seedHeritageAssets.js` o un importador controlado con fuente oficial.
  Ningún rol puede declarar un activo nuevo desde la web.
- El inspector conserva `asset.read` y todo el flujo de inspección, hallazgos, intervención y
  cierre, pero no crea ni edita activos.
- Si falta un activo, el inspector lo registra como hallazgo o solicitud de inventario; la
  incorporación al catálogo se hace por la vía oficial, no por un formulario libre.

## Consecuencias

- El historiador queda sin acceso a la curaduría 360°; su bandeja de contenido editorial se
  implementará en la siguiente fase con `content.edit` y `content.review`.
- El admin asume la aprobación y publicación de panoramas; se mantienen las validaciones de
  derechos, checksum, destinos y auditoría.
- Los tests de panorama cambian: el historiador recibe `403` y el admin publica y archiva.
- Los tests de conservación, evidencia y tiempo real dejan de crear activos por API y los
  insertan directamente como fixtures.
- La creación de activos deja de ser una capacidad de la aplicación. Las correcciones
  técnicas del catálogo se harán por importación oficial o por una edición administrativa
  auditada en una fase posterior.
- No hay migración de datos: los 10 activos existentes y los 25 POI clasificados se conservan.

## Alternativas consideradas

- Mantener al historiador como publicador 360°: se rechaza porque contradice el documento
  maestro y la decisión del responsable del proyecto.
- Permitir que inspector o admin creen activos con fuente obligatoria: se rechaza para la
  v1; la designación patrimonial no debe depender de un formulario de la aplicación.
- Dejar `/curaduria/panoramas` como alias del panel admin: se descarta para no conservar dos
  rutas con la misma función y evitar mensajes ambiguos sobre quién cura.

## Referencias

- Documento maestro teórico de CoroPatrimonio 360, roles y pantalla de inspección.
- `projects/backend/microservices/authorizationService.js`.
- `projects/backend/test/panorama.test.js`.
- `projects/frontend/e2e/panoramas.spec.ts`.
- D-33 en [`README.md`](./README.md).
