# Decisiones locales — Backend

Registro oficial: [`../../../memory/architecture_decisions.md`](../../../memory/architecture_decisions.md).
Aquí se conserva el detalle de las decisiones que afectan a la API, los datos, los servicios
y el despliegue del backend.

## 2026-12-04 — Configuración PM2 canónica en `infra-docs`

- **Contexto:** la configuración de PM2 vivía en `projects/backend/ecosystem.config.cjs`,
  separada de la carpeta de infraestructura que exige el profesor.
- **Decisión:** la copia canónica pasa a `infra-docs/infra/pm2/ecosystem.config.cjs`, con
  `cwd` calculado hacia `projects/backend` y logs en `projects/backend/logs/`.
- **Alternativas:** mantener una copia en el backend o duplicar la configuración. Se
  descartaron porque crean dos fuentes de verdad.
- **Consecuencias:** los comandos de PM2 se ejecutan desde la raíz con la ruta de
  `infra-docs`; el backend no necesita PM2 para desarrollo.
- **Enlaces:** [`../../../infra-docs/infra/pm2/ecosystem.config.cjs`](../../../infra-docs/infra/pm2/ecosystem.config.cjs).
