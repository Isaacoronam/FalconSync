# ADR-011 — Fuentes bajo demanda y contexto temporal de Chivito

| Campo        | Valor                                                                                                                                                                                                 |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Estado       | Aceptada e implementada                                                                                                                                                                               |
| Fecha        | 2026-11-30                                                                                                                                                                                            |
| Decisores    | Responsable del proyecto                                                                                                                                                                              |
| Relacionados | [`../FUENTES-RAG.md`](../anexos/FUENTES-RAG.md), [`../SEGURIDAD.md`](../SEGURIDAD.md), [`../IDENTIDAD.md`](../anexos/IDENTIDAD.md), [ADR-008](./ADR-008-identidad-chivito.md), [ADR-009](./ADR-009-telegram-mcp.md) |

## Contexto

La guía turística entrega citas verificables, pero mostrarlas en cada respuesta dificulta
la lectura. Además, una petición posterior como «¿y la fuente?» no puede asociarse a una
respuesta concreta si el canal no conserva contexto entre turnos. El comportamiento debe
ser igual en la web y Telegram, y el asistente debe continuar respondiendo solo con
evidencia curada, sin generación libre ni búsqueda en vivo.

## Decisión

- Chivito no muestra fuentes en la respuesta turística normal. Las citas se conservan
  internamente y se presentan cuando se solicitan explícitamente.
- Cada respuesta con evidencia tiene una acción «Ver fuentes». Una petición textual de
  fuentes en un diálogo con varias respuestas pregunta primero cuál respuesta se quiere
  consultar; se puede responder con el número o con una referencia inequívoca al tema.
- El historial turístico conserva como máximo seis preguntas y respuestas, con las citas si
  las hubo. Esto permite distinguir una respuesta documentada de una abstención. Los datos
  vencen 24 horas después de la última interacción y se eliminan mediante un
  índice TTL; no se guarda historial de salud, autenticación ni inspecciones en este
  almacén.
- La web usa un UUID opaco de conversación guardado en `sessionStorage`. Telegram usa el
  identificador del chat, guardado en MongoDB solo como HMAC-SHA-256 con el secreto de acceso.
  Los turnos y sus
  fuentes nunca se comparten entre canales.
- Si cambia la versión del corpus o vence el hilo, Chivito descarta el contexto anterior
  y no atribuye nuevas respuestas a fuentes antiguas.
- La respuesta conserva el formato extractivo y los límites editoriales del corpus. No
  se amplían citas ni se inventan detalles para alargar los mensajes.

## Consecuencias

- D-26 queda revisada: el turismo anónimo sí conserva contexto mínimo y temporal para
  resolver peticiones de fuentes; las conversaciones técnicas siguen con su política de
  90 días.
- La interfaz web y el mensaje `/privacidad` de Telegram informan de la retención.
- El MCP `consultar_guia` escribe contexto temporal, por lo que ya no se anuncia como
  herramienta estrictamente de solo lectura.
- Las pruebas cubren fuentes ocultas por defecto, selección de respuesta, aislamiento por
  chat y expiración configurada.

## Alternativas consideradas

- No conservar contexto: se descarta porque impide identificar la respuesta citada en
  peticiones posteriores, especialmente en Telegram.
- Guardar el historial completo o indefinidamente: se descarta por minimización de datos.
- Mostrar todas las fuentes ante una petición ambigua: se descarta para evitar mezclar
  referencias de varias respuestas.
- Añadir un LLM para extender los mensajes: se difiere; la respuesta continúa basada en
  fragmentos verificados y en sus permisos editoriales.
