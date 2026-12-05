# AGENTS.md — Mobile FalconSync

Estas instrucciones complementan el `AGENTS.md` raíz y `MEMORY.md`. Aplican a todo cambio
dentro de `projects/mobile/`.

## Estado actual

`projects/mobile/` es un **esqueleto de carpetas no compilable**. No contiene una app
Android funcional, no declara dependencias y no tiene configuración Gradle. No presentes
esta carpeta como una aplicación terminada ni ejecutes comandos de compilación que no
existen.

## Lectura obligatoria antes de trabajar

1. [`../../AGENTS.md`](../../AGENTS.md) — protocolo del repositorio.
2. [`../../MEMORY.md`](../../MEMORY.md) — identidad, reglas y mapa de memoria.
3. [`memory/README.md`](memory/README.md) — memoria local del móvil.
4. [`../../memory/architecture_decisions.md`](../../memory/architecture_decisions.md) y
   [`../../memory/error_solutions.md`](../../memory/error_solutions.md) — registro oficial.

## Objetivo técnico

La app de campo se plantea en Kotlin nativo con MVVM, Retrofit y GPS, según el estándar del
profesor. Cualquier implementación futura debe:

- consumir la misma API y el mismo contrato HTTP del backend;
- respetar RBAC y no replicar reglas de autorización en el cliente;
- manejar permisos de ubicación y conectividad intermitente sin inventar funciones;
- registrar decisiones y errores en `memory/` y en el índice raíz.

## Reglas de trabajo

- No afirmar que la app compila, se instala o se probó sin evidencia real.
- No añadir APKs, keystores ni credenciales al repositorio.
- No duplicar el modelo de datos del backend; usar los contratos publicados.
- Todo error superado se registra en `memory/error_solutions.md` y se indexa en
  `../../memory/error_solutions.md`.
