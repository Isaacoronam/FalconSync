# Decisiones locales — Frontend

Registro oficial: [`../../../memory/architecture_decisions.md`](../../../memory/architecture_decisions.md).
Aquí se conserva el detalle de las decisiones que afectan a la SPA, la marca y las pruebas
E2E.

## Identidad Chivito y assets

Decisión del 25 de noviembre de 2026 (D-30 y D-31; ADR-008). La identidad visual se genera desde maestros locales en `projects/frontend/design/source/` con `npm --prefix projects/frontend run brand:assets`; los derivados se publican en `src/assets/brand/` y `src/assets/images/badges/`. El logo con damero incrustado se recorta y se enmascara a círculo; el header, la administración y la autenticación usan el badge oficial de 128 px, y el favicon se genera desde el logo completo. La variante de cabeza queda como recurso compacto alternativo.

Chivito es la identidad del guía turístico; el apoyo técnico conserva su nombre y no usa su avatar. El chat sigue siendo HTTP/RAG, sin LLM externo ni WebSocket. La celebración del check-in solo se abre con `201` e insignia nueva; las insignias históricas sin `image` usan el medallón de su categoría. El detalle está en [`IDENTIDAD.md`](../../../infra-docs/anexos/IDENTIDAD.md) y [`ADR-008`](../../../infra-docs/ADR/ADR-008-identidad-chivito.md).
