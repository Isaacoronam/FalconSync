# FalconSync Frontend

Aplicación Angular 22 (core y compiler 22.3.2, CLI y build 22.3.0, TypeScript 6.0.3) para el mapa patrimonial de Santa Ana de Coro.

## Requisitos

- Node.js 26.13.0
- Backend FalconSync en `http://localhost:3000`
- MongoDB local con el seed ejecutado. El E2E usa por defecto el replica set
  `mongodb://127.0.0.1:27018` (`replicaSet=falconsyncTest`) porque conservación y
  evidencia requieren transacciones; se puede sobrescribir con `E2E_MONGODB_URI`.

## Comandos

```bash
npm install
npm start
npm test -- --watch=false
npm run build
npm run e2e
```

`npm start` usa `proxy.conf.json` para enviar `/api` al backend. La aplicación queda en `http://localhost:4200`.

## Estructura

```text
projects/frontend/
├── src/
│   ├── app/
│   │   ├── pages/            # Vistas enrutadas (carga diferida desde app.routes.ts)
│   │   ├── components/       # Componentes reutilizables: layout admin, selector de mapa, panel de evidencia
│   │   ├── services/         # Clientes HTTP y estado; subcarpetas guards/, interceptors/, validators/, utils/ y config/
│   │   ├── models/           # Contratos TypeScript de la API
│   │   └── app.ts, app.routes.ts, app.config.ts
│   ├── assets/               # Recursos públicos copiados a la raíz del sitio: imágenes de POI, marca y favicons
│   ├── environments/         # Configuración de entorno (apiUrl)
│   ├── styles/               # Parciales SCSS compartidos
│   └── index.html, main.ts, styles.scss
├── e2e/                      # Pruebas Playwright
├── scripts/                  # Generación de iconos de marca
└── angular.json, tsconfig*.json, proxy*.conf.json, playwright.config.ts, package.json
```

## Estructura relevante

- `src/app/pages/map/coro-map.component.ts`: mapa Leaflet, filtros y popups.
- `src/app/pages/aventuras/`: catálogo, detalle, progreso y check-in de aventuras. `aventura-list`, `aventura-detail` y `aventura-progreso` no tienen ruta activa: las rutas `/aventuras/*` redirigen a `/lugares`. Decidir en el cierre si se retiran.
- `src/app/pages/perfil/`: perfil privado, avatar, estadísticas, Chivito y fotos de check-in.
- `src/app/pages/admin/`: panel, listado de POI, formulario, auditoría y usuarios. El layout administrativo y el selector de mapa están en `src/app/components/admin/`.
- `src/app/pages/admin/aventuras/`: listado, creación/edición, paradas y QR de aventuras.
- `src/app/pages/conservation/`: reportes, triaje, inspecciones, hallazgos, evidencia, intervenciones, revisión y cierre. El panel de evidencia reutilizable está en `src/app/components/conservation/`.
- `src/app/pages/content/`: mesa editorial del historiador (`content-list`, `content-editor`) y reportes histórico-documentales (`historical-report-list`, `historical-report-detail`).
- `src/app/pages/admin/activos/`: catálogo técnico, edición versionada y historial de snapshots de activos patrimoniales.
- `src/app/services/conservation-api.service.ts`: cliente HTTP de reportes, inspecciones e intervenciones.
- `src/app/services/evidence-api.service.ts`: carga, listado y descarga privada de evidencia.
- `src/app/services/realtime.service.ts`: ticket Socket.IO, reconexión, contador y centro de notificaciones.
- `src/app/services/notification-api.service.ts`: notificaciones persistidas del usuario.
- `src/app/services/content-api.service.ts`: propuestas editoriales, fichas y revisión por pares.
- `src/app/services/historical-report-api.service.ts`: reportes histórico-documentales y su revisión.
- `src/app/services/heritage-asset-api.service.ts`: catálogo, edición con `If-Match` e historial de activos.
- `src/app/services/location-api.service.ts`: cliente HTTP de lugares.
- `src/app/services/admin-api.service.ts`: cliente HTTP del CRUD administrativo.
- `src/app/services/adventure-api.service.ts`: cliente HTTP de aventuras y paradas.
- `src/app/services/check-in-api.service.ts`: cliente HTTP de check-in; usa JSON o `multipart/form-data` según haya foto.
- `src/app/services/profile-api.service.ts`: perfil, avatar y blobs privados.
- `src/app/services/qr-admin-api.service.ts`: cliente HTTP para generar, reimprimir e invalidar el QR de un POI.
- `src/app/models/location.model.ts`: contrato TypeScript de `Location`.
- `src/app/models/admin.model.ts`: resumen, POI administrativo y auditoría.
- `src/app/models/adventure.model.ts`: contratos TypeScript de aventuras, paradas, progreso, check-in y QR.
- `src/app/models/profile.model.ts`: perfil, estadísticas, aventuras resumidas y check-in recientes.
- `src/environments/environment.ts`: URL base de la API.
- `proxy.conf.json`: proxy de desarrollo hacia el backend.
- `src/assets/images/locations/`: imágenes de los POI, referenciadas por el campo `images` de la API.
- `src/assets/images/badges/pois/`: 23 parches PNG con transparencia, uno por POI.
- `src/assets/images/badges/`: medallones SVG por categoría como respaldo de las insignias.
- `src/app/models/poi-badge.model.ts`: mapeo explícito `slug -> parche` para la UI.
- `src/assets/brand/`: logo circular (512 y 128 px), variante de cabeza, avatar y las cuatro
  poses transparentes de celebración de Chivito (1128–1170 px de ancho).
- `src/assets/audio/`: balido corto de Chivito para la celebración, reproducido a volumen bajo.
- `design/source/`: maestros locales del logo, la hoja de Chivito y el fondo; no se publican.
- `src/assets/favicon.ico`: favicon de FalconSync usado por `src/index.html`.
- `e2e/`: suite Playwright de mapa, autenticación, administración de POI, activos patrimoniales, aventuras, perfil, flujo de conservación con denegaciones/IDOR, mesa editorial y reportes histórico-documentales.

## Administración

- `/admin`: panel con métricas por estado y actividad reciente.
- `/admin/poi`: búsqueda, filtros, paginación, edición, archivo y restauración.
- `/admin/poi/nuevo` y `/admin/poi/:id/editar`: ficha completa con selector Leaflet limitado
  a Falcón y gestión de imágenes.
- `/admin/auditoria`: historial de acciones administrativas.
- `/admin/aventuras`: listado administrativo de aventuras, publicación, archivo y
  restauración.
- `/admin/aventuras/nuevo` y `/admin/aventuras/:id/editar`: creación y edición de
  aventuras.
- `/admin/aventuras/:id/paradas`: gestión y reordenamiento de paradas.
- `/admin/locations/:id/qr`: generación, reimpresión, impresión, descarga e invalidación del QR de check-in.

Públicas:

- `/aventuras`: catálogo de recorridos publicados.
- `/aventuras/:slug`: detalle de recorrido con paradas ordenadas.
- `/aventuras/:slug/progreso`: progreso del usuario autenticado.
- `/checkin`: escáner QR con cámara (`jsQR`), subida de una foto del QR y entrada manual; el
  token se guarda solo en memoria, sin TTL, y no se añade a la URL.
- `/checkin/:locationId`: check-in con geolocalización y foto posterior opcional.
- `/perfil`: perfil privado del usuario autenticado, con avatar, estadísticas, insignias,
  Chivito y galería paginada de visitas.

La tabla de POI se convierte en tarjetas por debajo de 700 px. Las imágenes públicas de POI se
suben al backend y se sirven desde `/api/uploads/...`. Los avatares y las fotos de check-in se
guardan en el almacenamiento privado y se solicitan como `Blob` autenticado; el frontend no
guarda archivos localmente.

El detalle funcional y de seguridad está en
[`../../../../infra-docs/anexos/ADMINISTRACION.md`](../../infra-docs/anexos/ADMINISTRACION.md) y
[`../../../../infra-docs/anexos/PERFIL.md`](../../infra-docs/anexos/PERFIL.md).

## Cartografía

El mapa usa tiles de OpenStreetMap con su atribución visible. Para producción debe revisarse la política de uso de tiles y evaluarse un proveedor con cuota o un servicio autoalojado.

El icono de los marcadores se genera con `L.divIcon`, por lo que no depende de las imágenes empaquetadas de Leaflet.

## Identidad y assets

- `npm run brand:assets` (dentro de `projects/frontend`) regenera logo circular, marca de
  cabeza, favicons, `apple-touch-icon`, avatar y poses de Chivito, y el fondo de Médanos.
- `npm run brand:poses` regenera los cuatro recortes transparentes de la celebración a partir
  de la hoja de Chivito, con matte suave, decontaminación del borde y reescalado nítido.
- Los maestros se leen de `design/source/`; los derivados se escriben en `src/assets/`.
- El balido de la celebración vive en `src/assets/audio/chivito-bleat.wav` y se reproduce a
  volumen 0,26; el diálogo permite silenciarlo. Proviene de Mixkit («Little goat bleat»,
  id. 319) y se usa bajo la Mixkit Sound Effects Free License.
- El logo se enmascara a círculo para eliminar el damero incrustado del PNG original.
- El fondo se aplica en `.app-shell::before` con overlay en `.app-shell::after`; en móvil se
  muestra como banda inferior.
- La guía se documenta en [`../../../../infra-docs/anexos/IDENTIDAD.md`](../../infra-docs/anexos/IDENTIDAD.md).

## Imágenes y favicon

Las tarjetas y los popups usan la primera ruta de `images` que devuelve la API. Si un POI no tiene imagen, la tarjeta conserva el punto de color por categoría y el popup se muestra sin imagen. Si una ruta falla al cargar, la tarjeta vuelve al punto de categoría y el popup oculta la imagen, sin romper el resto de la ficha.

Las imágenes fueron suministradas por el responsable del proyecto; la autoría y la licencia están pendientes de verificación antes de publicar.
