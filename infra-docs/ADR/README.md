# Registro de decisiones arquitectónicas — FALCONSYNC

| Campo | Valor |
|---|---|
| Fecha | 2026-12-08 |
| Estado | D-01 a D-17 aceptadas (D-09 a D-17 aprobadas el 2026-11-13); D-03 revisada el 2026-11-17; D-18 a D-20 y D-22 pendientes; D-21 retirada; D-23 parcial; D-24 a D-37 aceptadas entre el 2026-11-20 y el 2026-12-08 |
| Documentos relacionados | [`../PLAN-IMPLEMENTACION.md`](../archivo/PLAN-IMPLEMENTACION.md), [`../REQUISITOS.md`](../REQUISITOS.md), [`../RBAC.md`](../anexos/RBAC.md) |

## Estados

- **Aceptada:** decisión vigente y aplicable.
- **Propuesta:** requiere aprobación antes de implementar.
- **Pendiente:** depende de un tercero, presupuesto o entorno.
- **Rechazada:** se conserva para trazabilidad.

## Índice de ADR

| ADR | Tema | Estado |
|---|---|---|
| [ADR-001](./ADR-001-separacion-dominio.md) | Separación entre POI, activo, reporte, inspección, hallazgo e intervención | Aceptada por el plan |
| [ADR-002](./ADR-002-roles-capacidades.md) | Roles por capacidades y evolución del catálogo | Aceptada e implementada; catálogo de cuatro roles |
| [ADR-003](./ADR-003-evidencia-auditoria.md) | Evidencia privada y auditoría obligatoria | Propuesta; backend implementado; antimalware y retención pendientes |
| [ADR-004](./ADR-004-tiempo-real.md) | Socket.IO, ticket y notificaciones persistidas | Aceptada; implementada para reportes |
| [ADR-005](./ADR-005-rag-fuentes.md) | RAG con fuentes verificadas, citas y abstención | Aceptada (revisada 2026-11-17; addendum 2026-11-20): RAG v1 sin proveedor externo, respuesta extractiva e ingesta por CLI |
| [ADR-006](./ADR-006-visita-360.md) | Visita 360° obligatoria con derechos y fallback | Aceptada e implementada; contenido real pendiente |
| [ADR-007](./ADR-007-operacion-slo.md) | SLO, RPO/RTO, backups y rollback | Propuesta |
| [ADR-008](./ADR-008-identidad-chivito.md) | Identidad Chivito, chat HTTP/RAG y celebración de check-in | Aceptada e implementada |
| [ADR-009](./ADR-009-telegram-mcp.md) | Canal de Telegram vía MCP con identidad vinculada | Aceptada e implementada (MVP) |
| [ADR-010](./ADR-010-consentimiento-legal.md) | Consentimiento legal demostrable y verificación de correo | Aceptada e implementada |
| [ADR-011](./ADR-011-fuentes-chivito.md) | Fuentes bajo demanda y contexto temporal de Chivito | Aceptada e implementada |
| [ADR-012](./ADR-012-curaduria-360-admin.md) | Curaduría 360° exclusiva de admin y catálogo patrimonial de solo lectura | Aceptada e implementada |
| [ADR-013](./ADR-013-mesa-editorial-historiador.md) | Mesa editorial del historiador con revisión por pares | Aceptada e implementada |
| [ADR-014](./ADR-014-reportes-historicos-documentales.md) | Reportes histórico-documentales del historiador | Aceptada e implementada |
| [ADR-015](./ADR-015-edicion-tecnica-activos.md) | Edición técnica versionada de activos patrimoniales | Aceptada e implementada |
| [ADR-016](./ADR-016-qr-checkin-estable.md) | QR de check-in estable, reimprimible e invalidable | Aceptada e implementada |

## Diseño de Fase 1

Los siguientes documentos desarrollan las decisiones anteriores. Describen el diseño y, cuando
corresponde, indican qué partes ya están implementadas y cuáles siguen pendientes:

| Documento | Contenido |
|---|---|
| [`../MODELO-DATOS.md`](../anexos/MODELO-DATOS.md) | ER, diccionario, estados, invariantes, índices y proyección. |
| [`../CASOS-USO.md`](../anexos/CASOS-USO.md) | Casos, secuencias, errores y matriz de pruebas. |
| [`../openapi.yaml`](../openapi.yaml) | Contrato HTTP con estado `implemented`/`planned`. |
| [`../EVENTOS-TIEMPO-REAL.md`](../archivo/EVENTOS-TIEMPO-REAL.md) | Ticket, salas, eventos, cursor y reconexión. |
| [`../WIREFRAMES.md`](../anexos/WIREFRAMES.md) | Rutas, pantallas, estados y accesibilidad. |
| [`../360.md`](../anexos/360.md) | Derechos, visor, hotspots, fallback y pruebas 360°. |

## Registro de decisiones

| ID | Decisión | Estado | Consecuencia principal |
|---|---|---|---|
| D-01 | La visita 360° es obligatoria. | Aceptada | Modelo `Panorama`, derechos y visor entran en el alcance. |
| D-02 | Socket.IO es requisito duro. | Aceptada | Refactor de servidor, ticket y salas server-side. |
| D-03 | RAG sin proveedor externo en v1 (recuperación léxica y respuesta con citas); UNESCO 100777 es fuente histórica, no estado actual. | Aceptada (revisada 2026-11-17) | Respuesta extractiva con citas; materiales de UNESCO por curación; etiqueta `Histórico 2008`. |
| D-04 | Para POI no UNESCO se permite búsqueda externa etiquetada. | Aceptada | Guía turística con niveles D/E; asistente técnico no. |
| D-05 | Los reportes son solo para personal autorizado con sesión. | Aceptada | `report.create` y `report.read.own` exigen sesión y rol autorizado; `user` solo aporta evidencia a reportes abiertos del personal. |
| D-06 | El cierre exige intervención verificada. | Aceptada | Máquina de estados y verificación por otra persona. |
| D-07 | La marca pública es FALCONSYNC. | Aceptada | Tokens, textos y metadatos con esa marca. |
| D-08 | SLO, RPO y RTO quedan a criterio del plan. | Aceptada | Se congelan en Fase 0. |
| D-09 | MongoDB con replica set de un nodo en CI, staging y producción. | Aceptada | Permite transacciones; si se rechaza, se usan agregados embebidos e idempotencia. |
| D-10 | Evidencia privada con streaming autenticado; nunca en `/api/uploads`. | Aceptada | Hash, acceso auditado y retención. |
| D-11 | Socket.IO para notificaciones; el chat puede usar HTTP/SSE. | Aceptada | Menor acoplamiento y escalado separado. |
| D-12 | RAG léxico con filtros como línea base; vectores tras evaluación. | Aceptada | No se asume búsqueda vectorial en MongoDB local. |
| D-13 | `/admin` para sistema; `/inspecciones` para conservación. | Aceptada | Separación de capacidades y navegación. |
| D-14 | `user` es el rol de sistema; “Turista” es su etiqueta. | Aceptada | No se crea rol `tourist`. |
| D-15 | El admin no es inspector implícito. | Aceptada | `break-glass` excepcional y auditado. |
| D-16 | ~~`asset.manage` para inspector y admin; admin no inspecciona.~~ | Reemplazada por D-33 | Se retira el alta libre de activos; admin tampoco inspecciona. |
| D-17 | La identidad del reportante es visible a inspector/revisor, nunca pública. | Aceptada | Privacidad y triaje. |
| D-18 | Audio y multilingüe son condicionales. | Pendiente | Si se confirman, entran en Fases 0, 1 y 6. |
| D-19 | Hosting, dominio, TLS y región. | Pendiente | Bloquea Fase 9. |
| D-20 | Instancia única o clúster con Redis. | Pendiente | Define Socket.IO y escalado. |
| D-21 | Proveedor RAG, presupuesto y tratamiento de datos. | Retirada (2026-11-17) | No aplica en v1: RAG sin proveedor externo. |
| D-22 | Herramienta de monitoreo y alertas. | Pendiente | Bloquea observabilidad de Fase 9. |
| D-23 | Retención de evidencia y conversaciones. | Parcial (revisada 2026-11-30): turismo 24 h de inactividad/6 respuestas; técnico 90 días; evidencia pendiente | TTL por canal y máximo de turnos; minimización de datos. |
| D-24 | Clasificación patrimonial explícita de POI (`patrimonialStatus`). | Aceptada (2026-11-20) | Enum con `sin_clasificar` por defecto; evita tratar POI turísticos como patrimonio y reemplaza la etiqueta `unesco` sin verificación. |
| D-25 | Ingesta RAG por CLI y manifiestos; sin subida de PDF en v1. | Aceptada (2026-11-20) | Sin parser ni superficie de archivos; corpus reproducible y auditado. |
| D-26 | Conversaciones turísticas anónimas sin persistencia; técnicas 90 días. | Revisada por ADR-011 (2026-11-30) | Chivito guarda hasta 6 preguntas y respuestas turísticas durante 24 h desde la última interacción, con citas si las hubo; técnicas 90 días. |
| D-27 | El historiador valida y propone fuentes; admin ejecuta `source.manage`. | Aceptada (2026-11-20) | RBAC sin cambios; la CLI exige actor autorizado y auditoría. |
| D-28 | Búsqueda externa en vivo (RF-60) diferida a v1.1. | Aceptada (2026-11-20) | v1 responde solo con corpus curado y fechado. |
| D-29 | Apertura del asistente solo con cobertura oficial verificada. | Aceptada (2026-11-20) | Sin cobertura suficiente: modo restringido o no se abre. |
| D-30 | Chivito es la identidad del guía turístico; el apoyo técnico no usa su avatar ni su voz. | Aceptada (2026-11-25) | Chat, perfil y celebración comparten personaje; conservación mantiene su separación. |
| D-31 | La celebración de check-in solo se abre con `201` y una insignia nueva; los registros sin imagen usan el medallón de su categoría. | Aceptada (2026-11-25) | No se festejan errores ni duplicados; no se inventan datos de insignias. |
| D-32 | Chivito muestra fuentes solo bajo demanda y aclara la respuesta cuando hay varias candidatas. | Aceptada por ADR-011 (2026-11-30) | Mismo comportamiento web/Telegram, con citas retenidas en el hilo temporal. |
| D-33 | Curaduría 360° exclusiva de admin y catálogo patrimonial de solo lectura. | Aceptada por ADR-012 (2026-12-05) | Se retiran `asset.manage`, `/curaduria/panoramas` y la publicación 360° del historiador. |
| D-34 | Mesa editorial del historiador con propuestas versionadas y revisión por pares. | Aceptada por ADR-013 (2026-12-06) | `content.edit` y `content.review` pasan a tener API y pantalla; el autor no revisa su propuesta. |
| D-35 | Reportes histórico-documentales con cola propia y resolución mediante propuesta editorial. | Aceptada por ADR-014 (2026-12-06) | `HistoricalReport` y `historical.report.*` exclusivos del historiador; la aprobación de la propuesta resuelve el reporte en transacción. |
| D-36 | Edición técnica versionada de activos patrimoniales con motivo y auditoría. | Aceptada por ADR-015 (2026-12-06) | `HeritageAsset.version`, `HeritageAssetVersion` y `asset.edit` exclusivo de admin; el alta sigue siendo por seed/importación. |
| D-37 | QR de check-in estable, reimprimible e invalidable. | Aceptada por ADR-016 (2026-12-08) | Token HMAC por lugar y versión; reimprimir no invalida; solo la invalidación explícita cambia el QR; el escáner usa `jsQR` y foto. |

## Regla de cambio

Una decisión aceptada solo se cambia con un ADR nuevo que indique:

1. la decisión anterior y su motivo;
2. el contexto del cambio;
3. el impacto en requisitos, datos, API, pruebas y operación;
4. la fecha y el responsable de la aprobación.
