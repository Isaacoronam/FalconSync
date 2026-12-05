# infra-docs — Documentación e infraestructura de FalconSync

Este directorio es la fuente de documentación del proyecto y la casa de máquinas que pide la
estructura del profesor. Un tema tiene un solo documento canónico; los anexos, la evidencia y
el archivo no compiten con él.

## Identidad

| Campo | Valor |
|---|---|
| Nombre de entrega | `prj14-FalconSync` |
| Proyecto en el catálogo | `prj14-coro-360` |
| Producto | FalconSync |
| Puerto de producción | `18514` |
| Base del catálogo | `db_prj14_coro360` |
| Base solicitada | `db_prj14_falconsync` (pendiente de aprobación) |
| Subdominio del catálogo | `coro-360.atd-latam.com` |
| Subdominio solicitado | `falconsync.atd-latam.com` (pendiente de aprobación) |
| Servidor institucional | `testing.atd-latam.com` |

El catálogo del profesor todavía usa `prj14-coro-360`, `db_prj14_coro360` y
`coro-360.atd-latam.com`. FalconSync es la marca del producto y `prj14-FalconSync` es el
nombre de entrega. El cambio de base y subdominio se solicitó al profesor; hasta tener
confirmación no se aplica en caliente ni se declara aprobado.

## Documentos canónicos

| Documento | Responde | Autoridad sobre |
|---|---|---|
| [`SISTEMA.md`](SISTEMA.md) | Qué es, alcance, stack, estado y estructura | Visión general y estado actual |
| [`REQUISITOS.md`](REQUISITOS.md) | Reglas, actores, historias, RF y RNF | Requisitos verificables y trazabilidad |
| [`ARQUITECTURA.md`](ARQUITECTURA.md) | Componentes, módulos, datos, API y despliegue | Vista técnica |
| [`PRODUCTO.md`](PRODUCTO.md) | Qué puede hacer el usuario y cómo se comporta | Funcionalidad y UX |
| [`OPERACION.md`](OPERACION.md) | Entornos, arranque, SLO, backups y runbook | Operación y recuperación |
| [`SEGURIDAD.md`](SEGURIDAD.md) | Amenazas, controles, RBAC, legal y derechos | Seguridad y privacidad |
| [`RAG.md`](RAG.md) | Fuentes, ingesta, recuperación, citas y evaluación | Asistentes y corpus |
| [`ADR/`](ADR/README.md) | Decisiones arquitectónicas formales | Decisiones aceptadas o propuestas |

## Mapa de carpetas

```text
infra-docs/
├── README.md              # este índice
├── SISTEMA.md             # qué es y estado
├── REQUISITOS.md          # reglas, historias y requisitos
├── ARQUITECTURA.md        # vista técnica
├── PRODUCTO.md            # funcionalidad y UX
├── OPERACION.md           # entornos, SLO y runbook
├── SEGURIDAD.md           # amenazas, RBAC, legal y derechos
├── RAG.md                 # asistentes y corpus
├── openapi.yaml           # contrato HTTP con estado por operación
├── ADR/                   # decisiones arquitectónicas
├── anexos/                # detalle técnico de apoyo
├── evidencia/             # evaluaciones, pentesting y reportes
├── archivo/               # documentos históricos o reemplazados
├── infra/
│   ├── nginx/             # proxy inverso y TLS
│   ├── pm2/               # procesos de producción
│   ├── deploy/            # despliegue
│   └── env/               # variables de producción sin secretos
├── manuales/              # manuales PDF
└── logos/                 # copias de distribución de la marca
```

## Anexos, evidencia y archivo

- [`anexos/`](anexos/) contiene detalle técnico vigente: modelo de datos, casos de uso,
  wireframes, RBAC, legal, derechos de imágenes, corpus de POI, fuentes RAG, identidad y
  documentación por módulo. Se enlazan desde los canónicos; no se citan como autoridad
  principal.
- [`evidencia/`](evidencia/) contiene evaluaciones RAG y el procedimiento de pentesting. No
  es documentación de comportamiento vigente. El pentesting **no se ejecutó**.
- [`archivo/`](archivo/) contiene planes y estados históricos. Cada archivo lleva una nota de
  reemplazo. No se usa como estado actual.
- [`infra/`](infra/) contiene la configuración de despliegue. No se declara desplegada hasta
  validarla en el servidor institucional.
- [`manuales/`](manuales/) y [`logos/`](logos/) contienen copias de distribución; las fuentes
  canónicas siguen en los proyectos.

## Reglas de convivencia documental

1. Si un tema ya tiene canónico, no se crea otro documento: se actualiza el canónico.
2. `context/` es la fuente de reglas de negocio y contratos HTTP.
3. `memory/` es la fuente de experiencia: decisiones, errores y bitácora.
4. `ADR/` es la fuente formal de decisiones arquitectónicas.
5. Todo documento nuevo debe justificar por qué no cabe en uno existente.
6. Todo documento lleva al inicio su estado, fecha de revisión y responsable.
7. No se borra información: se mueve a `archivo/` con una nota de reemplazo.
8. No se escriben secretos, tokens ni valores de `.env`.

## Verificación

- Enlaces: revisar que todos los `README.md`, canónicos y ADR resuelvan.
- Contrato: `openapi.yaml` debe ser YAML válido y mantener el estado por operación.
- Infraestructura: `bash -n infra/deploy/deploy.sh`, `node -e` sobre el PM2 y `nginx -t` solo
  en el servidor.
- Estado: las cifras de pruebas y corpus se fechan; no se presentan como perpetuas.

## Pendientes de aprobación

- `db_prj14_falconsync` y `falconsync.atd-latam.com`.
- Las 5 reglas de gobernanza del monorepo, que el material de Semana 5-6 menciona pero no
  transcribe.
- Confirmación de si el repositorio se copia dentro de `srv-testing-projects/` o se entrega
  standalone.
