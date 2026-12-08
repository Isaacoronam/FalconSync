# ADR-014 — Reportes histórico-documentales del historiador

| Campo | Valor |
|---|---|
| Estado | Aceptada e implementada |
| Fecha | 2026-12-06 |
| Decisores | Responsable del proyecto |
| Relacionados | [`ADR-013`](./ADR-013-mesa-editorial-historiador.md), [`../anexos/RBAC.md`](../anexos/RBAC.md), [`../anexos/MODELO-DATOS.md`](../anexos/MODELO-DATOS.md), [`../PRODUCTO.md`](../PRODUCTO.md) |

## Contexto

La mesa editorial resolvió la corrección de fichas publicadas, pero el historiador seguía sin
un lugar para registrar incidencias documentales: una fuente faltante, una fecha dudosa, una
atribución sin respaldo, un problema de derechos o una clasificación patrimonial que necesita
contraste. La cola de conservación no sirve para esto: diagnostica el estado físico del activo,
la atiende el inspector y sus estados, evidencias y cierres son técnicos.

`PRODUCTO.md` dejó esta función como la primera pendiente del dominio editorial, con cola y
revisión separadas de conservación. La mesa editorial no debía absorberla porque una propuesta
de contenido presupone que ya se decidió qué corregir y por qué.

## Decisión

- Se crea la colección `HistoricalReport` para una incidencia documental sobre un POI
  publicado. Categorías: `missing_source`, `date`, `attribution`, `rights`, `classification`
  y `other`; prioridades `low`, `normal` y `high`.
- Estados: `open`, `accepted`, `rejected` y `resolved`. El autor edita un reporte abierto o
  rechazado; al editar uno rechazado, vuelve a `open` y se limpia la revisión anterior.
- Solo el rol `historian` accede a `/contenido/reportes` y a `/api/historical-reports` con
  `historical.report.create` y `historical.report.review`. El admin y el inspector reciben
  `403`; no revisan textos históricos ni comparten la cola de conservación.
- El autor no revisa su propio reporte (`SELF_REVIEW_FORBIDDEN`). Otro historiador con
  `historical.report.review` lo acepta o rechaza. El rechazo exige un motivo de al menos
  10 caracteres.
- Un reporte aceptado se corrige con una `ContentProposal` vinculada. La propuesta guarda
  `historicalReportId`, exige que el reporte siga aceptado y que el destino coincida, y se
  somete a la revisión por pares ya existente.
- La aprobación de la propuesta resuelve el reporte (`resolved`, `resolvedAt`, `resolvedBy` y
  `contentProposalId`) dentro de la misma transacción y con auditoría obligatoria. Si el
  reporte cambió de estado o de destino, la aprobación se aborta.
- Las fuentes de respaldo son URLs estructuradas (título, URL, autoría y editorial), no
  adjuntos binarios. No se captura GPS, no se reutiliza `Report` y no se crean inspecciones.
- Se registran auditoría (`historical_report.*`) y notificaciones in-app/correo best-effort
  al crear, reabrir, revisar y resolver. El enlace de la notificación abre el reporte.

## Consecuencias

- Aparecen `HistoricalReport`, `api/historical-reports/`, `historicalReportService.js`,
  `/contenido/reportes` y `/contenido/reportes/:id`. No hay migración de datos.
- `ContentProposal` incorpora `historicalReportId`; la aprobación editorial necesita MongoDB
  como replica set, igual que la conservación.
- Un reporte aceptado puede tener varias propuestas: las rechazadas no lo resuelven y el
  autor puede rehacer la corrección. El reporte guarda la última propuesta vinculada.
- No hay borrado lógico ni reapertura de un reporte resuelto en esta fase. Si la ficha vuelve
  a fallar, se crea un reporte nuevo con su trazabilidad.
- La edición técnica de `HeritageAsset` y la prioridad automática o SLA siguen pendientes.
- La cola es interna del equipo editorial: cualquier historiador con `historical.report.review`
  puede leer un reporte por su identificador, aunque la bandeja de revisión solo liste los
  abiertos ajenos y los que ya revisó.

## Alternativas consideradas

- Reutilizar `Report` y sus estados de conservación: se rechaza porque mezclaría diagnósticos
  técnicos, evidencias privadas e inspecciones con correcciones documentales.
- Resolver el reporte con una nota manual sin propuesta editorial: se rechaza porque no
  aplicaría la corrección ni dejaría la revisión por pares que exige la mesa editorial.
- Permitir que el admin revise reportes documentales: se rechaza porque el admin concentra la
  curaduría 360° y la gobernanza, no la curaduría de textos históricos.
- Añadir adjuntos binarios al reporte: se difiere; las fuentes se registran como URLs y la
  evidencia privada sigue reservada a conservación.

## Referencias

- [`ADR-013`](./ADR-013-mesa-editorial-historiador.md) y D-34.
- `projects/backend/databases/models/HistoricalReport.js`.
- `projects/backend/microservices/historicalReportService.js`.
- `projects/backend/test/historicalReports.test.js`.
- `projects/frontend/e2e/historical-reports.spec.ts`.
- D-35 en [`README.md`](./README.md).
