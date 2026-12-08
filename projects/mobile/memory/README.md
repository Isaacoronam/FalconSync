# Memoria local — Mobile

Guarda las decisiones y los errores de la futura app Android de campo. Hoy la carpeta es un
esqueleto no compilable; la memoria debe reflejar ese estado sin inventar implementación.

El registro oficial sigue siendo [`../../../memory/architecture_decisions.md`](../../../memory/architecture_decisions.md)
y [`../../../memory/error_solutions.md`](../../../memory/error_solutions.md); aquí se conserva el
detalle y desde la raíz se enlaza.

## Archivos

- `architecture_decisions.md`: decisiones sobre Kotlin, MVVM, Retrofit, GPS, permisos y
  sincronización.
- `error_solutions.md`: errores confirmados durante una implementación real.

## Regla principal

No registres como implementado nada que no exista en código compilable. Si una decisión es
una propuesta, márcala como propuesta.
