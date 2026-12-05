# rag-context — índice del contexto RAG

Este directorio es un **índice**, no una copia. El nombre `rag-context/` alinea el repositorio
con la estructura del monorepo del profesor, pero la fuente de verdad sigue en los
documentos existentes. No se duplican archivos aquí.

| Contenido | Fuente canónica |
|---|---|
| Contexto del sistema y del negocio | [`../context/system_context.md`](../context/system_context.md) |
| Reglas de negocio y RBAC | [`../context/business_rules.md`](../context/business_rules.md) |
| Contratos HTTP | [`../context/api_contracts.md`](../context/api_contracts.md) y [`../../infra-docs/openapi.yaml`](../infra-docs/openapi.yaml) |
| Modelo de datos y diccionario | [`../infra-docs/anexos/MODELO-DATOS.md`](../infra-docs/anexos/MODELO-DATOS.md) |
| Corpus de POI | [`../infra-docs/anexos/CORPUS-POI.md`](../infra-docs/anexos/CORPUS-POI.md) |
| Fuentes, ingesta y evaluación RAG | [`../infra-docs/RAG.md`](../infra-docs/RAG.md) y [`../infra-docs/anexos/FUENTES-RAG.md`](../infra-docs/anexos/FUENTES-RAG.md) |
| Evidencia de evaluación | [`../infra-docs/evidencia/evaluacion-rag/`](../infra-docs/evidencia/evaluacion-rag) |

## Regla

Si un dato ya vive en `context/` o en `infra-docs/`, se enlaza desde aquí. Solo se crea un
archivo nuevo en `rag-context/` si el profesor exige que el contenido esté físicamente en
esta carpeta; en ese caso se mueve la fuente, no se copia.
