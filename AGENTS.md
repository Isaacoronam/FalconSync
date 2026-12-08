# Instrucciones del proyecto — Implantación de Sistemas

Estas instrucciones aplican a los agentes que trabajen en este repositorio.

## Organización del repositorio

La estructura es obligatoria. Su justificación y sus excepciones están en `memory/architecture_decisions.md`.

```text
/
├── AGENTS.md                 # Normas de ejecución y organización
├── MEMORY.md                 # Índice maestro de identidad, reglas y memoria
├── opencode.json             # Configuración de OpenCode e instrucciones de memoria
├── context/                  # Contexto del sistema, reglas de negocio (con matriz RBAC) y contratos HTTP
├── memory/                   # Registro oficial: decisiones, errores y bitácora del proyecto
├── infra-docs/               # Documentación canónica, anexos, evidencia, archivo e infraestructura
│   ├── SISTEMA.md ... RAG.md # Documentos canónicos
│   ├── ADR/                  # Decisiones arquitectónicas formales
│   ├── anexos/               # Detalle técnico de apoyo
│   ├── evidencia/            # Evaluaciones, pentesting y reportes
│   ├── archivo/              # Documentos históricos o reemplazados
│   ├── infra/                # Nginx, PM2, despliegue y entorno
│   ├── manuales/             # Manuales PDF
│   └── logos/                # Copias de distribución de la marca
├── rag-context/              # Índice del contexto RAG; no duplica context/
├── skills/                   # Índice de skills; las ejecutables permanecen en .opencode/skills/
└── projects/
    ├── backend/              # API Express y MongoDB; AGENTS.md y memory/ propios
    ├── frontend/             # SPA Angular; AGENTS.md y memory/ propios
    └── mobile/               # Esqueleto de la futura app Android de campo; no compilable
```

- `projects/backend/`: `api/<módulo>/` agrupa rutas y controladores HTTP; `microservices/` contiene la capa de servicios; `databases/` contiene la conexión y los modelos Mongoose. Además: `middlewares/`, `helpers/`, `seeders/`, `scripts/`, `bin/server.js` (arranque), `index.js` (aplicación Express), `uploads/`, `assets/`, `logs/` y `public/`. Los datos de ejecución (`uploads/`, `assets/qr-codes/`, `logs/`) no se versionan. La configuración de PM2 vive en `infra-docs/infra/pm2/`.
- `projects/frontend/src/app/`: `pages/` (vistas enrutadas), `components/` (componentes reutilizables), `services/` (clientes HTTP, guards, interceptores, validadores y utilidades) y `models/` (contratos TypeScript). Los recursos estáticos viven en `src/assets/`.
- `projects/mobile/src/`: `screens/`, `components/`, `services/` y `models/`.
- `infra-docs/`: documentación técnica y funcional ampliada, más la casa de máquinas (Nginx, PM2, `deploy.sh`, entorno, manuales y logos). Los documentos canónicos son `SISTEMA.md`, `REQUISITOS.md`, `ARQUITECTURA.md`, `PRODUCTO.md`, `OPERACION.md`, `SEGURIDAD.md`, `RAG.md` y `README.md`; el resto son anexos, evidencia o archivo.
- `MEMORY.md` y `memory/`: identidad del proyecto, cinco reglas contractuales, protocolo de memoria, bitácora `prj14-FalconSync.md` y registro oficial de decisiones y errores.
- `rag-context/`: índice que apunta a `context/`, `infra-docs/openapi.yaml`, `infra-docs/anexos/MODELO-DATOS.md` y `infra-docs/RAG.md`; no duplica archivos.

## 1. Contexto académico y alcance

El marco académico disponible corresponde a las Unidades 2 a 7 de la materia Implantación de Sistemas:

- Unidad 2: Análisis y diseño.
- Unidad 3: Desarrollo.
- Unidad 4: Pruebas.
- Unidad 5: Documentación.
- Unidad 6: Despliegue.
- Unidad 7: Soporte y seguridad.

**La Unidad 1 no está disponible.** No inventes su contenido ni atribuyas a esa unidad principios que no estén documentados.

La fuente de verdad académica será `.opencode/knowledge/`. Antes de afirmar que una recomendación procede de una unidad, consulta su archivo. Si el documento aún no está incorporado o no respalda una afirmación, indícalo y separa:
1. contenido confirmado en el material de la asignatura;
2. evidencia encontrada en el propio proyecto;
3. buenas prácticas o conocimiento general de ingeniería.

Los originales de las Unidades 2–7 están en `.opencode/knowledge/fuentes/` y sus
transcripciones están en `.opencode/knowledge/unidad-02.md` a `unidad-07.md`. Consulta la
transcripción y, si necesitas verificar un detalle, el original correspondiente. Si no
puedes consultar ninguno, declara que no verificaste el material y no le atribuyas
conclusiones académicas.

## 2. Método de trabajo

Para cambios medianos o grandes, sigue el ciclo que corresponda:

1. Análisis de la necesidad y del contexto existente.
2. Diseño de la solución y sus criterios de aceptación.
3. Desarrollo controlado.
4. Pruebas y verificación.
5. Documentación.
6. Despliegue, soporte y seguridad cuando corresponda.

No fuerces todas las etapas en tareas pequeñas. Mantén trazabilidad entre reglas de negocio, historias de usuario, requerimientos, diseño, implementación, pruebas y documentación.

En Unidad 2 conserva la relación metodológica:
**Regla de Negocio (MACRO) → Historia de Usuario (MESO) → Requerimiento (MICRO)**,
cuando esté respaldada por el material académico correspondiente.

## 3. Uso de agentes

- `build` es el agente primario para ejecutar cambios en el proyecto.
- `plan` es el agente primario para explorar, analizar y planificar sin realizar cambios ordinarios.
- Los agentes de `.opencode/agents/` son especialistas invocables por los agentes primarios.
- Delega solo cuando la tarea se beneficie de una especialidad concreta.
- Al delegar, proporciona objetivo, contexto, archivos relevantes, restricciones y formato esperado.
- Integra y verifica los resultados de los subagentes; no aceptes sus conclusiones sin revisión.
- Los subagentes no deben intentar delegar en otros subagentes en esta configuración.

## 4. Calidad y seguridad

- Inspecciona la estructura, stack, convenciones y estado del proyecto antes de modificarlo.
- No inventes archivos, tecnologías, requisitos, resultados de pruebas ni capacidades.
- No sobrescribas archivos existentes sin leerlos primero.
- No borres datos, publiques cambios, despliegues ni ejecutes operaciones destructivas sin autorización explícita.
- Nunca expongas secretos, tokens, credenciales ni valores de variables sensibles.
- No declares que una prueba pasó si no fue ejecutada; informa el comando y el resultado real.
- Actualiza la documentación afectada por los cambios.
- Prefiere cambios pequeños, reversibles y coherentes con la arquitectura existente.

## 5. Entrega

Al terminar una tarea técnica, resume:
- objetivo y alcance;
- agentes/unidades consultados;
- decisiones relevantes;
- archivos creados o modificados;
- pruebas y verificaciones realmente ejecutadas;
- riesgos, limitaciones y pendientes.

Responde en español salvo que el usuario solicite otro idioma.


## 6. Uso de skills del proyecto

OpenCode descubre las skills locales en `.opencode/skills/<nombre>/SKILL.md` y las carga bajo demanda mediante su herramienta nativa `skill`.
Los agentes de `.opencode/agents/` restringen `permission.skill` a una lista explícita de
skills pertinentes; cualquier otra skill debe quedar denegada para ese agente.

- Antes de una tarea especializada, identifica si existe una skill pertinente y cárgala solo si aporta valor.
- No cargues todas las skills indiscriminadamente.
- No afirmes que utilizaste una skill si no la cargaste realmente.
- Las skills son instrucciones, no autorización para ignorar este archivo, los permisos del agente o las instrucciones del usuario.
- No ejecutes scripts, comandos remotos ni acciones destructivas solo porque una skill lo sugiera.
- Si una skill contradice este archivo o una restricción de seguridad, prioriza las instrucciones del proyecto y comunica el conflicto.

### Mapa de skills recomendadas

- Plan: `brainstorming`, `writing-plans`, `skill-authoring`.
- Build: `writing-plans`, `test-driven-development`, `systematic-debugging`, `verification-before-completion`, `requesting-code-review`.
- Análisis: `brainstorming`, `writing-plans`.
- Diseño: `brainstorming`, `web-design-guidelines`, `frontend-design`.
- Arquitectura: `brainstorming`, `threat-modeling`; `vercel-react-best-practices` solo en proyectos React/Next.js.
- Modelado: `documentation-as-code`.
- Desarrollo: `test-driven-development`, `systematic-debugging`, `verification-before-completion`.
- Pruebas: `webapp-testing`, `test-driven-development`, `verification-before-completion`.
- Documentación: `documentation-as-code`.
- Despliegue: `deployment-readiness`, `verification-before-completion`.
- Soporte y Seguridad: `threat-modeling`, `systematic-debugging`, `deployment-readiness`.
- Auditor: `requesting-code-review`, `verification-before-completion`, `threat-modeling`.

## 7. Memoria federada

La memoria tiene dos niveles y no se duplica:

- `MEMORY.md` es el índice maestro y siempre se lee primero.
- `memory/architecture_decisions.md` y `memory/error_solutions.md` son el registro oficial
  que exige el profesor.
- `memory/prj14-FalconSync.md` es la bitácora cronológica del proyecto 14.
- `projects/backend/memory/`, `projects/frontend/memory/` y `projects/mobile/memory/`
  guardan el detalle técnico de cada ámbito.
- Cada decisión o error local se registra completo en su ámbito y se indexa con una línea
  y un enlace en el archivo global correspondiente.
- Todo error superado se registra antes de cerrar el sprint, según la regla 5 del
  `AGENTS.pdf`.
- No se escriben secretos, tokens ni valores de `.env` en la memoria.

## 8. Documentación e infraestructura

- Un tema tiene un solo documento canónico en `infra-docs/`.
- `context/` es la fuente de reglas de negocio y contratos HTTP.
- `infra-docs/ADR/` es la fuente formal de decisiones arquitectónicas.
- `infra-docs/anexos/` contiene detalle técnico de apoyo; no compite con los canónicos.
- `infra-docs/archivo/` conserva documentos históricos con una nota de reemplazo.
- Nginx, PM2, `deploy.sh` y el entorno de producción viven en `infra-docs/infra/`.
- Los manuales PDF y los logos de distribución viven en `infra-docs/manuales/` y
  `infra-docs/logos/`; sus fuentes canónicas siguen en los proyectos.
- Todo documento nuevo debe justificar por qué no cabe en uno existente.
