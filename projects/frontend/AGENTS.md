# AGENTS.md — Frontend FalconSync

Estas instrucciones complementan el `AGENTS.md` raíz y `MEMORY.md`. Aplican a todo cambio
dentro de `projects/frontend/`.

## Lectura obligatoria antes de trabajar

1. [`../../AGENTS.md`](../../AGENTS.md) — protocolo del repositorio.
2. [`../../MEMORY.md`](../../MEMORY.md) — identidad, reglas y mapa de memoria.
3. [`memory/README.md`](memory/README.md) — memoria local del frontend.
4. [`../../memory/architecture_decisions.md`](../../memory/architecture_decisions.md) y
   [`../../memory/error_solutions.md`](../../memory/error_solutions.md) — registro oficial.

## Stack y estructura

- Angular 22 con componentes Standalone y Signals. No se usa NgModule.
- `src/app/pages/` contiene vistas enrutadas; `components/`, `services/` y `models/` siguen
  la separación existente. Los recursos estáticos viven en `src/assets/`.
- La identidad visual se genera desde `design/source/`; los derivados publicados están en
  `src/assets/brand/` e `src/assets/images/badges/`. No editar dos veces el mismo logo.
- El proyecto usa Angular 22.3.2 y TypeScript 6.0.3, alineado con el estándar del profesor.
  La actualización se validó con pruebas unitarias, build y E2E.

## Comandos

```bash
npm run start
npm run test -- --watch=false
npm run build
npm run e2e
```

Desde la raíz: `npm run test:frontend`, `npm run build`, `npm run e2e` y `npm run verify`.

## Reglas de trabajo

- Prettier: `printWidth: 100`, comillas simples y parser Angular para HTML.
- No duplicar lógica de autorización: la decisión real está en el backend.
- Respetar la accesibilidad, los estados vacíos, los errores visibles y el diseño responsive.
- No inventar capturas, pruebas visuales ni resultados de E2E.
- Todo error superado se registra en `memory/error_solutions.md` y se indexa en
  `../../memory/error_solutions.md`.
- Toda decisión local se registra en `memory/architecture_decisions.md` y se indexa en
  `../../memory/architecture_decisions.md`.
- No leer ni versionar secretos, tokens ni archivos `.env`.
