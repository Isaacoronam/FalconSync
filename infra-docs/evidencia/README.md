# Evidencia — evaluaciones y pruebas

Este directorio conserva evidencia de ejecución. **No es documentación de comportamiento
vigente**: los resultados son históricos y deben citarse con fecha y comando.

## Contenido

| Ruta | Qué es | Estado |
|---|---|---|
| [`evaluacion-rag/`](evaluacion-rag/) | Resultados de las evaluaciones v1 a v5 del corpus RAG. | Histórico; v5 es la última registrada. |
| [`PENTESTING.md`](PENTESTING.md) | Procedimiento de pruebas ofensivas con Strix. | Procedimiento, no ejecución. |

## Reglas

- No se declara una prueba como aprobada si no se ejecutó.
- Cada resultado debe indicar fecha, comando, entorno y base de datos.
- La evaluación RAG no sustituye las pruebas de regresión del código.
- El pentesting requiere autorización escrita, entorno aislado y datos ficticios.
- La evidencia no se edita para que “coincida” con una expectativa; se crea una versión nueva.

## Referencias

- [`../RAG.md`](../RAG.md) — arquitectura y evaluación vigente.
- [`../SEGURIDAD.md`](../SEGURIDAD.md) — controles y brechas.
- [`../anexos/FUENTES-RAG.md`](../anexos/FUENTES-RAG.md) — política de fuentes.
