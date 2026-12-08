# Errores y soluciones — Frontend

Registro oficial: [`../../../memory/error_solutions.md`](../../../memory/error_solutions.md).
Cada entrada local tiene una línea en el índice global. No dupliques el texto completo allí.

## E2E de scroll del mapa intermitente en Edge headless

- **Síntoma:** `e2e/map.spec.ts` fallaba de forma intermitente al comprobar que la rueda
  desplazaba la lista de POI; `scrollTop` se quedaba en 0 y el poll agotaba 5 s.
- **Causa confirmada:** la rueda simulada con `page.mouse.wheel` no siempre llega al
  contenedor con scroll en Edge headless. La lista sí tiene `overflow: auto` y desbordamiento
  real; el fallo estaba en la simulación, no en la interfaz.
- **Solución aplicada:** desplazar el panel con `element.scrollBy` dentro de `evaluate` y
  comprobar que `window.scrollY` no cambia. Así se verifica el comportamiento del contenedor
  sin depender del reparto de eventos de la rueda.
- **Verificación:** `playwright test e2e/map.spec.ts --repeat-each=3` pasó 3/3 y
  `npm run verify` terminó con 19/19 E2E el 2026-11-18.

## El envío de una propuesta nueva no era visible y el aviso se perdía al navegar

- **Síntoma:** en `/contenido/nuevo` solo aparecía «Guardar borrador»; el botón «Guardar y
  enviar a revisión» no se renderizaba. Después de corregirlo, el aviso «Propuesta enviada»
  desaparecía al navegar a `/contenido/:id`.
- **Causa confirmada:** `canSubmit()` exigía `proposal !== null`, pero en el modo nuevo la
  propuesta todavía no existe. El aviso se guardaba solo en el estado del componente que la
  navegación destruía.
- **Solución aplicada:** `canSubmit()` se basa en `canEdit()` y admite el modo nuevo;
  `saveDraft(false)` crea el borrador sin navegar, el envío se completa y luego se navega con
  `?aviso=enviada`; `ngOnInit` lee el parámetro y muestra el aviso en el componente nuevo.
- **Verificación:** `npm run e2e -- e2e/content.spec.ts` → 1/1; el flujo verifica el aviso, el
  estado «En revisión», la aprobación por otro historiador y la ficha pública actualizada.
- **Prevención:** el E2E recorre el alta, el envío, la revisión y la aplicación; la condición
  de envío cubre explícitamente el modo nuevo.

## La tabla de reportes documentales no mostraba el título

- **Síntoma:** el spec de la bandeja esperaba el título del reporte y la fila solo mostraba la
  ficha; la incidencia no se identificaba en la lista.
- **Causa confirmada:** la columna principal renderizaba `location.title`; el campo `title` del
  reporte no se incluía en la tabla.
- **Solución aplicada:** la columna «Reporte» muestra `report.title` y deja la ficha como
  metadato con la versión; el encabezado y el `data-label` se ajustaron.
- **Verificación:** `npm run test -- --watch=false --include=...historical-report-list...` →
  2/2; suite frontend completa → 140/140.
- **Prevención:** el spec exige el título y la ficha en la misma fila.

## Las páginas de activos no resolvían sus imports relativos

- **Síntoma:** el build falló con `Could not resolve "../../../components/..."` en
  `admin-asset-list` y `admin-asset-form`.
- **Causa confirmada:** las páginas están en `pages/admin/activos/<pagina>/`, un nivel más
  profundo que `pages/admin/poi/`; `../../../` apuntaba a `pages`, no a `app`.
- **Solución aplicada:** cambiar los imports a `../../../../components`, `../../../../models` y
  `../../../../services`.
- **Verificación:** `npm run build` correcto y `npm run test -- --watch=false` → 142/142.
- **Prevención:** el build de Angular resuelve todos los imports; las páginas nuevas anidadas
  deben contar los niveles desde `src/app/`.

## El escáner QR quedaba inutilizable sin `BarcodeDetector`

- **Síntoma:** en Edge/Chrome de Windows, Firefox y Safari el botón «Abrir cámara y escanear»
  aparecía deshabilitado. Solo quedaba la entrada manual por JSON, que no es usable para un
  turista. Además, el token escaneado se perdía a los 15 minutos aunque el QR siguiera vigente.
- **Causa confirmada:** `CheckinEscanerComponent` deshabilitaba la cámara si
  `window.BarcodeDetector` no existía; la API solo está soportada en macOS, ChromeOS y Android.
  `CheckInSessionService` aplicaba un TTL de 15 minutos en memoria.
- **Solución aplicada (2026-12-08):** decodificación con `jsQR` sobre canvas para cámara y foto;
  se añadió «Subir foto del QR»; se eliminó el TTL del servicio de sesión; se añadió el acceso
  «Escanear QR» al menú y al mapa; la ficha admin reimprime sin invalidar.
- **Verificación:** `npm run test -- --watch=false` 143/143; `npm run build` correcto; E2E
  `coro-aventura.spec.ts` 10/10, incluida la subida de un PNG generado por el backend y la
  reimpresión del QR.
- **Prevención:** el E2E sube una foto real del QR y el unitario de sesión ya no depende de
  caducidad; la cámara exige HTTPS fuera de localhost y se muestra un mensaje explícito.
