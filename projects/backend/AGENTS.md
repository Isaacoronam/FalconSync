# AGENTS.md — Backend FalconSync

Estas instrucciones complementan el `AGENTS.md` raíz y `MEMORY.md`. Aplican a todo cambio
dentro de `projects/backend/`.

## Lectura obligatoria antes de trabajar

1. [`../../AGENTS.md`](../../AGENTS.md) — protocolo del repositorio.
2. [`../../MEMORY.md`](../../MEMORY.md) — identidad, reglas y mapa de memoria.
3. [`memory/README.md`](memory/README.md) — memoria local del backend.
4. [`../../memory/architecture_decisions.md`](../../memory/architecture_decisions.md) y
   [`../../memory/error_solutions.md`](../../memory/error_solutions.md) — registro oficial.

## Stack y estructura

- Node.js 26 ESM, Express 5, MongoDB/Mongoose y Zod.
- `api/<módulo>/` agrupa rutas y controladores; `microservices/` contiene la lógica de
  negocio; `databases/` contiene la conexión y los modelos; `middlewares/`, `helpers/`,
  `seeders/` y `scripts/` mantienen sus responsabilidades actuales.
- `index.js` construye la app y `bin/server.js` la pone a escuchar. Las pruebas importan
  `index.js`.
- `uploads/images` es público; `uploads/documents` es privado y solo se sirve por endpoints
  autenticados. No mezclar ambas rutas.
- La configuración de PM2 vive en `infra-docs/infra/pm2/ecosystem.config.cjs`; no crear una
  segunda copia canónica en el backend.

## Comandos

```bash
npm run dev
npm test
npm run seed
npm run seed:verify
npm run rag:evaluate
```

Desde la raíz: `npm run test:backend`, `npm run verify` y `npm run e2e`.

## Reglas de trabajo

- Preservación quirúrgica: editar lo necesario, no reescribir controladores funcionales.
- Validar entrada y autorización en el servidor; los guards del frontend no sustituyen RBAC.
- No leer, imprimir ni versionar `.env`, tokens, credenciales ni evidencia privada.
- Conservación, evidencia, RAG y todas las suites usan MongoDB como replica set de un nodo
  en `27018`; `27017` pertenece a un servicio de Windows ajeno a FalconSync.
- Todo error superado se registra en `memory/error_solutions.md` y se indexa en
  `../../memory/error_solutions.md`.
- Toda decisión local se registra en `memory/architecture_decisions.md` y se indexa en
  `../../memory/architecture_decisions.md`.
- No declares una prueba como aprobada sin ejecutarla e informar el comando y el resultado.
