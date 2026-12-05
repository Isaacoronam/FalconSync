# Memoria del proyecto — protocolo y plantillas

Este directorio guarda la memoria oficial de FalconSync. `MEMORY.md` es el índice maestro
y este archivo explica cómo se escribe. La memoria local de cada ámbito vive en
`projects/backend/memory/`, `projects/frontend/memory/` y `projects/mobile/memory/`.

## Regla de propiedad

| Ámbito | Escribe en | Registra en la raíz |
|---|---|---|
| Global, estructura, CI, seguridad transversal | `memory/architecture_decisions.md` y `memory/error_solutions.md` | Es su propio registro |
| Backend | `projects/backend/memory/` | Una línea con enlace |
| Frontend | `projects/frontend/memory/` | Una línea con enlace |
| Móvil | `projects/mobile/memory/` | Una línea con enlace |
| Hitos y entregas | `memory/prj14-FalconSync.md` | No aplica |

Una entrada local no se copia completa a la raíz. La raíz conserva el resumen de una línea,
la fecha y el enlace al detalle. Así se cumple la regla 5 del `AGENTS.pdf` sin duplicar.

## Plantilla de decisión

```md
## YYYY-MM-DD — Título breve

- **Contexto:** situación que obligó a decidir.
- **Decisión:** qué se eligió y desde cuándo.
- **Alternativas:** opciones descartadas y por qué.
- **Consecuencias:** impacto en código, datos, API, pruebas u operación.
- **Enlaces:** archivos, ADR o documentación relacionada.
```

## Plantilla de error superado

```md
## YYYY-MM-DD — Título breve

- **Síntoma:** qué se observó.
- **Causa confirmada:** por qué ocurrió; no una hipótesis.
- **Solución aplicada:** pasos concretos.
- **Verificación:** comando o prueba que demuestra la corrección.
- **Prevención:** prueba o control que evita la reaparición.
```

## Plantilla de bitácora

```md
## YYYY-MM-DD — Hito o entrega

- Hecho principal.
- Enlaces a documentación, ADR, PR o despliegue.
- Pendientes o riesgos abiertos.
```

## Reglas

- No se registran hipótesis como causas confirmadas.
- No se borran entradas anteriores: se corrigen con una nota fechada.
- No se escriben secretos, tokens, contraseñas ni valores de `.env`.
- La documentación funcional no se copia aquí; se enlaza desde `infra-docs/`.
- Una decisión aceptada solo se cambia con otra decisión o un ADR que explique el motivo.
