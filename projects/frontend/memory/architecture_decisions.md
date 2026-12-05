# Decisiones locales — Frontend

Registro oficial: [`../../../memory/architecture_decisions.md`](../../../memory/architecture_decisions.md).
Aquí se conserva el detalle de las decisiones que afectan a la SPA, la marca y las pruebas
E2E.

## Identidad Chivito y assets

Decisión del 25 de noviembre de 2026 (D-30 y D-31; ADR-008). La identidad visual se genera desde maestros locales en `projects/frontend/design/source/` con `npm --prefix projects/frontend run brand:assets`; los derivados se publican en `src/assets/brand/` y `src/assets/images/badges/`. El logo con damero incrustado se recorta y se enmascara a círculo; el header, la administración y la autenticación usan el badge oficial de 128 px, y el favicon se genera desde el logo completo. La variante de cabeza queda como recurso compacto alternativo.

Chivito es la identidad del guía turístico; el apoyo técnico conserva su nombre y no usa su avatar. El chat sigue siendo HTTP/RAG, sin LLM externo ni WebSocket. La celebración del check-in solo se abre con `201` e insignia nueva; las insignias históricas sin `image` usan el medallón de su categoría. El detalle está en [`IDENTIDAD.md`](../../../infra-docs/anexos/IDENTIDAD.md) y [`ADR-008`](../../../infra-docs/ADR/ADR-008-identidad-chivito.md).

## Actualización a Angular 22

- **Contexto:** el estándar del profesor exige Angular 22 y el proyecto estaba en Angular
  21.2.26 con TypeScript 5.9. La actualización debía preservar la experiencia y las pruebas.
- **Decisión:** actualizar a Angular 22.3.2, CLI/build 22.3.0 y TypeScript 6.0.3 con
  `ng update` y sus migraciones oficiales. Se mantiene Standalone + Signals, sin NgModule
  y sin `zone.js`.
- **Alternativas:** saltar directamente a Angular 22 sin migraciones se descartó por el
  riesgo de romper plantillas con navegación segura; fijar versiones 21 se descartó por
  incumplir el estándar.
- **Consecuencias:** la migración envolvió dos cadenas opcionales en
  `$safeNavigationMigration()` y desactivó dos diagnósticos extendidos de nulabilidad en
  `tsconfig.app.json`. TypeScript 6 exige revisar tipados nuevos. El build, las 131 pruebas
  unitarias y los 51 E2E aprobados (6 omitidos) quedaron en verde.
- **Enlaces:** [`package.json`](../package.json), [`tsconfig.app.json`](../tsconfig.app.json),
  [`README.md`](../README.md) y [`AGENTS.md`](../AGENTS.md).
