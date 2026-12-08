# Decisiones locales — Frontend

Registro oficial: [`../../../memory/architecture_decisions.md`](../../../memory/architecture_decisions.md).
Aquí se conserva el detalle de las decisiones que afectan a la SPA, la marca y las pruebas
E2E.

## Identidad Chivito y assets

Decisión del 25 de noviembre de 2026 (D-30 y D-31; ADR-008). La identidad visual se genera desde maestros locales en `projects/frontend/design/source/` con `npm --prefix projects/frontend run brand:assets`; los derivados se publican en `src/assets/brand/` y `src/assets/images/badges/`. El logo con damero incrustado se recorta y se enmascara a círculo; el header, la administración y la autenticación usan el badge oficial de 128 px, y el favicon se genera desde el logo completo. La variante de cabeza queda como recurso compacto alternativo.

Chivito es la identidad del guía turístico; el apoyo técnico conserva su nombre y no usa su avatar. El chat sigue siendo HTTP/RAG, sin LLM externo ni WebSocket. La celebración del check-in solo se abre con `201` e insignia nueva; las insignias históricas sin `image` usan el medallón de su categoría. El detalle está en [`IDENTIDAD.md`](../../../infra-docs/anexos/IDENTIDAD.md) y [`ADR-008`](../../../infra-docs/ADR/ADR-008-identidad-chivito.md).

## Actualización a Angular 22

- **Contexto:** el estándar del profesor exige Angular 22 y el proyecto estaba en Angular
  21.2.26 con TypeScript 5.9. La actualización debía preservar la experiencia y las pruebas.
- **Decisión:** actualizar a Angular 22.3.2, CLI/build 22.3.0 y TypeScript 6.0.3 con
  `ng update` y sus migraciones oficiales. Se mantiene Standalone + Signals, sin NgModule
  y sin `zone.js`.
- **Alternativas:** saltar directamente a Angular 22 sin migraciones se descartó por el
  riesgo de romper plantillas con navegación segura; fijar versiones 21 se descartó por
  incumplir el estándar.
- **Consecuencias:** la migración envolvió dos cadenas opcionales en
  `$safeNavigationMigration()` y desactivó dos diagnósticos extendidos de nulabilidad en
  `tsconfig.app.json`. TypeScript 6 exige revisar tipados nuevos. El build, las 131 pruebas
  unitarias y los 51 E2E aprobados (6 omitidos) quedaron en verde.
- **Enlaces:** [`package.json`](../package.json), [`tsconfig.app.json`](../tsconfig.app.json),
  [`README.md`](../README.md) y [`AGENTS.md`](../AGENTS.md).

## 2026-12-05 — Reportes sin GPS, adjuntos y centro de notificaciones

- **Contexto:** el formulario de reportes pedía latitud, longitud y precisión; la evidencia
  solo se podía adjuntar después; no había aviso visual cuando un reporte cambiaba.
- **Decisión:** el destino es un único POI o activo; se eliminaron los tres campos GPS de la
  web y del detalle; se añadió selección múltiple de imágenes/PDF con validación de tipo y
  10 MB; los archivos se suben después de crear el reporte y un fallo no duplica el reporte;
  el admin modera desde `/reportes`; el header incorpora una campana con contador y panel.
- **Alternativas:** subir evidencia en el mismo multipart del reporte (descartada por
  fragilidad transaccional); enviar GPS aunque no se muestre (descartada por minimización).
- **Consecuencias:** `RealtimeService` pide un ticket nuevo en cada reconexión; el proxy de
  desarrollo reenvía `/socket.io`; el presupuesto de estilos del header subió a 12 kB.
- **Enlaces:** [`report-list.component.ts`](../src/app/pages/conservation/report-list/report-list.component.ts),
  [`realtime.service.ts`](../src/app/services/realtime.service.ts),
  [`site-header.component.html`](../src/app/components/layout/site-header/site-header.component.html).

## 2026-12-05 — Curaduría 360° solo admin y retiro del alta de activos

- **Contexto:** el header mostraba “Curaduría 360°” al historiador y `/curaduria/panoramas`
  duplicaba el panel admin. La pantalla de inspecciones incluía el formulario “Nuevo activo
  patrimonial”, con latitud y longitud manuales.
- **Decisión:** eliminar `curatorGuard`, `canCuratePanoramas()` y las rutas
  `/curaduria/panoramas*`; dejar `/admin/panoramas` como único panel de curaduría, protegido
  por `adminGuard`. `canManagePanoramas()` queda como única comprobación de curaduría. Se
  retira el formulario de alta de activos, `canManageAssets`, `createAsset` y
  `CreateAssetPayload`; el catálogo se consulta con `listAssets()`.
- **Alternativas:** mantener `/curaduria` como alias (descartada por duplicar rutas); dejar
  el formulario solo para admin (descartada porque la designación patrimonial no se declara
  desde la app).
- **Consecuencias:** el E2E de panoramas verifica que el historiador recibe acceso denegado y
  que admin aprueba y publica; la pantalla de inspecciones ya no captura coordenadas; el
  build y las 131 pruebas unitarias siguen en verde.
- **Enlaces:** [`auth.service.ts`](../src/app/services/auth.service.ts),
  [`auth.guard.ts`](../src/app/services/guards/auth.guard.ts),
  [`app.routes.ts`](../src/app/app.routes.ts),
  [`inspection-list.component.ts`](../src/app/pages/conservation/inspection-list/inspection-list.component.ts),
  [`ADR-012`](../../infra-docs/ADR/ADR-012-curaduria-360-admin.md).

## 2026-12-06 — Mesa editorial del historiador

- **Contexto:** el historiador no tenía una pantalla para corregir fichas ni un flujo visible
  de revisión. Las capacidades `content.edit` y `content.review` solo existían en la matriz.
- **Decisión:** añadir `/contenido` (bandeja propia y por revisar), `/contenido/nuevo` y
  `/contenido/:id`, protegidas por `authGuard` y `historianGuard`. `AuthService` expone
  `canEditContent()` y `canReviewContent()`; el header muestra “Contenido” solo al
  historiador. El editor separa campos editoriales, citas y resumen, muestra el diff entre
  `baseSnapshot` y `proposed`, deshabilita el formulario fuera de `draft`/`rejected` y oculta
  las acciones de revisión al autor. El aviso de guardado o envío viaja como `?aviso=` para
  sobrevivir a la navegación.
- **Alternativas:** reutilizar el formulario de administración de POI (descartada porque
  incluye datos técnicos y no tiene revisión); editar en línea sin diff (descartada por
  dificultar la revisión); mantener el aviso solo en memoria (descartada porque se pierde al
  navegar).
- **Consecuencias:** el E2E `content.spec.ts` cubre propuesta, envío, revisión por otro
  historiador y actualización de la ficha pública; el editor conserva las citas existentes
  aunque la UI solo edite título, URL, autoría y editorial; las fechas de las citas se
  preservan desde la API.
- **Enlaces:** [`content-list.component.ts`](../src/app/pages/content/content-list/content-list.component.ts),
  [`content-editor.component.ts`](../src/app/pages/content/content-editor/content-editor.component.ts),
  [`content-api.service.ts`](../src/app/services/content-api.service.ts),
  [`app.routes.ts`](../src/app/app.routes.ts),
  [`ADR-013`](../../infra-docs/ADR/ADR-013-mesa-editorial-historiador.md).

## 2026-12-06 — Bandeja y detalle de reportes histórico-documentales

- **Contexto:** la mesa editorial resolvía propuestas de contenido, pero el historiador no
  tenía dónde registrar ni revisar incidencias documentales sobre una ficha publicada.
- **Decisión:** añadir `/contenido/reportes` y `/contenido/reportes/:id` bajo
  `authGuard` e `historianGuard`. La bandeja ofrece “Mis reportes” y “Por revisar”, filtros por
  estado, categoría y prioridad, y un formulario de alta con POI publicado, prioridad y hasta
  cinco fuentes URL. El detalle permite editar un reporte abierto o rechazado, aceptar o
  rechazar el reporte de otro historiador y, si está aceptado, abrir
  `/contenido/nuevo?reporte=:id` para crear la propuesta editorial vinculada.
- **Alternativas:** resolver el reporte con una nota manual (descartada por no corregir la ficha
  ni mantener revisión por pares); reutilizar `/reportes` de conservación (descartada por
  mezclar roles y estados); usar un modal único para alta y detalle (descartada por perder
  trazabilidad y enlaces directos).
- **Consecuencias:** el editor de contenido preselecciona la ficha y envía
  `historicalReportId`; el detalle muestra el estado, las fuentes, el revisor y la propuesta
  vinculada; el E2E `historical-reports.spec.ts` recorre alta, aceptación, propuesta, aprobación
  y resolución.
- **Enlaces:** [`historical-report-list.component.ts`](../src/app/pages/content/historical-report-list/historical-report-list.component.ts),
  [`historical-report-detail.component.ts`](../src/app/pages/content/historical-report-detail/historical-report-detail.component.ts),
  [`historical-report-api.service.ts`](../src/app/services/historical-report-api.service.ts),
  [`content-editor.component.ts`](../src/app/pages/content/content-editor/content-editor.component.ts),
  [`ADR-014`](../../infra-docs/ADR/ADR-014-reportes-historicos-documentales.md).

## 2026-12-06 — Administración de activos versionados

- **Contexto:** el catálogo solo se podía consultar; una corrección técnica no tenía pantalla,
  motivo ni historial y dependía del seed.
- **Decisión:** añadir `/admin/activos` y `/admin/activos/:id/editar` bajo `adminGuard`. La
  lista muestra nombre, código, tipo, UNESCO, protección, dirección y versión. El formulario
  edita los campos técnicos, exige un motivo de al menos 10 caracteres, usa `If-Match` y
  conserva la geometría `Polygon` sin modificarla. El historial muestra versión, fecha, actor,
  motivo, campos y snapshot. `AuthService` expone `canEditAssets()` para admin.
- **Alternativas:** editar el seed (descartada por falta de trazabilidad y despliegue);
  formulario sin motivo (descartada por auditoría insuficiente); editar `Polygon` en la misma
  tabla (descartada por complejidad y riesgo de corromper el levantamiento).
- **Consecuencias:** el E2E `admin-assets.spec.ts` edita la Plaza Antillana, verifica la versión
  1, el historial y la persistencia en la lista; el catálogo público conserva el activo y el
  alta sigue fuera de la web.
- **Enlaces:** [`admin-asset-list.component.ts`](../src/app/pages/admin/activos/admin-asset-list/admin-asset-list.component.ts),
  [`admin-asset-form.component.ts`](../src/app/pages/admin/activos/admin-asset-form/admin-asset-form.component.ts),
  [`heritage-asset-api.service.ts`](../src/app/services/heritage-asset-api.service.ts),
  [`app.routes.ts`](../src/app/app.routes.ts),
  [`ADR-015`](../../infra-docs/ADR/ADR-015-edicion-tecnica-activos.md).

## 2026-12-08 — Escáner QR con jsQR, foto y token sin TTL

- **Contexto:** el escáner solo funcionaba si el navegador exponía `BarcodeDetector`
  (macOS, ChromeOS y Android). En Edge/Chrome de Windows, Firefox y Safari el botón de cámara
  quedaba deshabilitado y la entrada manual por JSON no era un respaldo usable. Además,
  `CheckInSessionService` descartaba el token a los 15 minutos aunque el QR siguiera vigente.
- **Decisión:** usar `jsQR` sobre un canvas para la cámara y para una foto subida por el
  usuario; mantener la entrada manual como opción avanzada. Eliminar el TTL del servicio de
  sesión: el token vive en memoria hasta consumirse o limpiarse. Añadir «Escanear QR» al menú
  superior/móvil y un CTA en el mapa. La ficha admin del QR permite reimprimir sin invalidar y
  exige confirmación para invalidar. El QR conserva el payload JSON para no atarlo al dominio.
- **Alternativas:** cambiar el QR a una URL y usar la cámara nativa (descartada mientras el
  subdominio definitivo esté pendiente: ataría el QR impreso al dominio); depender de una
  librería que gestione la cámara completa (descartada: `jsQR` reutiliza el manejo de cámara
  existente y pesa menos); mantener la entrada manual como único respaldo (descartada: no es
  usable para un turista).
- **Consecuencias:** la cámara y la foto funcionan en los navegadores habituales; la cámara
  sigue exigiendo HTTPS fuera de localhost. El chunk lazy del escáner incorpora `jsqr`.
  `check-in-session.service.spec.ts` ya no prueba caducidad. El E2E sube un PNG generado por
  el backend y verifica que `jsQR` lo decodifica.
- **Verificación:** frontend 143/143; build correcto; E2E `coro-aventura.spec.ts` 10/10;
  reimpresión y foto verificadas.
- **Enlaces:** [`checkin-escaner.component.ts`](../src/app/pages/aventuras/checkin-escaner/checkin-escaner.component.ts),
  [`check-in-session.service.ts`](../src/app/services/check-in-session.service.ts),
  [`qr-imprimir.component.ts`](../src/app/pages/admin/aventuras/qr-imprimir/qr-imprimir.component.ts),
  [`qr-admin-api.service.ts`](../src/app/services/qr-admin-api.service.ts),
  [`ADR-016`](../../infra-docs/ADR/ADR-016-qr-checkin-estable.md).
