# ADR-013 — Mesa editorial del historiador con revisión por pares

| Campo | Valor |
|---|---|
| Estado | Aceptada e implementada |
| Fecha | 2026-12-06 |
| Decisores | Responsable del proyecto |
| Relacionados | [`ADR-012`](./ADR-012-curaduria-360-admin.md), [`../anexos/RBAC.md`](../anexos/RBAC.md), [`../anexos/MODELO-DATOS.md`](../anexos/MODELO-DATOS.md), [`../PRODUCTO.md`](../PRODUCTO.md) |

## Contexto

`content.edit` y `content.review` existían en el catálogo de capacidades, pero no tenían
endpoints ni pantalla. El historiador no podía corregir una ficha publicada sin pedirle al
admin que editara el POI completo, y esa edición no dejaba un flujo de revisión separado.

El ADR-012 retiró al historiador de la curaduría 360° y le conservó su dominio editorial:
textos históricos, fuentes y fichas. La mesa editorial quedó explícitamente para una fase
posterior. Esta decisión implementa ese espacio sin ampliar el alcance a reportes
histórico-documentales ni a la edición de datos técnicos del patrimonio.

## Decisión

- Se crea la colección `ContentProposal` para representar una propuesta editorial sobre una
  ficha `Location` publicada. Guarda el estado original (`baseSnapshot`), los campos
  propuestos, el resumen del cambio, el autor, el revisor y las fechas de cada transición.
- Estados: `draft`, `submitted`, `approved` y `rejected`. Una propuesta rechazada puede
  editarse y volver a `draft`; el autor conserva la posibilidad de corregirla.
- La API vive en `/api/content` y exige `content.edit` para crear, editar y enviar. La
  revisión exige `content.review`. Ambas capacidades son exclusivas del rol `historian`.
- El autor no puede aprobar ni rechazar su propia propuesta. La aprobación requiere otra
  persona con `content.review`, lo que mantiene la revisión por pares.
- La aprobación aplica únicamente los campos editoriales (`historicalPeriod`,
  `historicalStory`, `whatIs`, `interestingFacts`, `visitorInfo`, `contentSources` y
  `contentCitations`) y actualiza `contentReviewedAt` y `updatedBy`. No modifica
  coordenadas, categoría, estado, imágenes ni datos de conservación.
- Antes de aplicar el cambio se comprueba que la ficha no haya cambiado desde el
  `baseSnapshot`. Si cambió, la aprobación responde `409 CONTENT_STALE` con los campos
  afectados y no se aplica nada. La propuesta debe rehacerse o descartarse.
- La aprobación se ejecuta en una transacción: ficha y propuesta se actualizan juntas y la
  auditoría es obligatoria. El resto de transiciones escriben auditoría best-effort.
- Se notifica por Socket.IO y correo, de forma best-effort, al enviar una propuesta a los
  demás historiadores y al autor cuando se aprueba o rechaza.
- La SPA incorpora `/contenido`, `/contenido/nuevo` y `/contenido/:id`, protegidas por
  `authGuard` y `historianGuard`. La navegación muestra “Contenido” solo al historiador.
- El admin y el inspector no acceden a la mesa editorial. El admin conserva la curaduría
  360° y el inspector conserva la conservación; ninguno revisa textos históricos.

## Consecuencias

- Aparece una colección nueva y un módulo `api/content/`; no se migran datos existentes.
- El catálogo `Location` no necesita un campo `version` para este flujo: la detección de
  obsolescencia se hace comparando el snapshot de la propuesta con la ficha actual.
- La aprobación editorial requiere MongoDB como replica set, igual que las transacciones de
  conservación.
- Las citas estructuradas se editan en la mesa; las fuentes generales se registran como
  URLs. No se implementa todavía un gestor bibliográfico completo.
- Los reportes histórico-documentales del historiador siguen pendientes. Esta decisión no
  los crea ni reutiliza la cola de conservación.
- Las notificaciones de contenido amplían `NOTIFICATION_TYPES` y la auditoría amplía
  `AUDIT_ACTIONS`, sin alterar los eventos de conservación.

## Alternativas consideradas

- Editar `Location` directamente con `content.edit`: se rechaza porque no habría revisión,
  diff ni control de obsolescencia.
- Permitir la autoaprobación: se rechaza porque elimina la revisión por pares y contradice
  la separación de responsabilidades del documento maestro.
- Dar `content.review` al admin: se rechaza en esta fase porque la matriz vigente asigna la
  curaduría de textos al historiador y el admin ya concentra la curaduría 360°.
- Reutilizar la cola de reportes de conservación: se rechaza porque mezclaría diagnósticos
  técnicos con correcciones documentales y rompería la separación de roles.

## Referencias

- [`ADR-012`](./ADR-012-curaduria-360-admin.md) y D-33.
- `projects/backend/databases/models/ContentProposal.js`.
- `projects/backend/microservices/contentService.js`.
- `projects/backend/test/content.test.js`.
- `projects/frontend/e2e/content.spec.ts`.
- D-34 en [`README.md`](./README.md).
