# Identidad visual y Chivito — FALCONSYNC

> **Anexo técnico.** Documento de detalle subordinado a [`../PRODUCTO.md`](../PRODUCTO.md). Se conserva por precisión técnica; si hay contradicción, prevalece el canónico y se corrige este anexo.


| Campo | Valor |
|---|---|
| Versión | 1.4 |
| Fecha | 2026-11-28 |
| Estado | Implementado en la SPA; derechos de las imágenes pendientes de registro formal |
| Relacionados | [`REQUISITOS.md`](../REQUISITOS.md), [`WIREFRAMES.md`](./WIREFRAMES.md), [`AVENTURAS.md`](./AVENTURAS.md), [`DISENO-UX.md`](./DISENO-UX.md), [`ADR-008`](../ADR/ADR-008-identidad-chivito.md) |

## 1. Objetivo

FalconSync debe sentirse como una plataforma turística de Falcón, no como una plantilla
genérica. La identidad se apoya en tres referencias aportadas por el responsable del proyecto:

1. El logo circular de FalconSync con Chivito, las dunas y el sol.
2. La hoja de personaje de Chivito.
3. El paisaje minimalista de los Médanos de Coro.

Chivito es el guía turístico virtual. No es un inspector, no emite diagnósticos y no sustituye
una fuente oficial.

## 2. Recursos y generación

Los maestros se conservan en `projects/frontend/design/source/` y no se publican en el build.
Los derivados se generan con `npm run brand:assets` desde
`projects/frontend/scripts/generate-brand-assets.mjs`.

| Recurso | Origen | Salida | Uso |
|---|---|---|---|
| Logo completo | `falconsync-logo-source.png` | `src/assets/brand/falconsync-logo.png` (512×512) | Referencia y touch icon |
| Logo para UI | Derivado del logo | `src/assets/brand/falconsync-logo-128.png` (128×128) | Header, sidebar administrativa y autenticación |
| Marca de cabeza | Recorte del logo | `src/assets/brand/falconsync-mark-96.png` | Variante compacta disponible; no se usa en la UI actual |
| Favicon | Logo completo | `favicon.ico`, `favicon-32.png` | Navegador |
| Touch icon | Logo completo sobre crema | `apple-touch-icon.png` (180×180) | Pantalla de inicio iOS |
| Avatar de Chivito | Hoja de personaje | `src/assets/brand/chivito-avatar.png` | Chat, perfil y check-in |
| Bienvenida | Hoja de personaje | `src/assets/brand/chivito-welcome.webp` | Estado vacío del chat, aplanada sobre blanco |
| Pensamiento | Hoja de personaje | `src/assets/brand/chivito-thinking.webp` | Indicador de espera del chat |
| Sorpresa | Hoja de personaje | `src/assets/brand/chivito-surprise.webp` | Reserva de expresión |
| Celebración | Hoja de personaje | `src/assets/brand/chivito-celebration.webp` | Maestro de la pose |
| Celebración recortada | Derivado transparente | `src/assets/brand/chivito-celebration-cutout.webp` (1128×642) | Pose de brazos arriba |
| Celebración · risa | Derivado de la hoja | `src/assets/brand/chivito-celebration-laugh.webp` (1140×930) | Alternancia de reacción |
| Celebración · sorpresa | Derivado de la hoja | `src/assets/brand/chivito-celebration-surprised.webp` (1170×840) | Alternancia de reacción |
| Celebración · gafas | Derivado de la hoja | `src/assets/brand/chivito-celebration-sunglasses.webp` (1140×690) | Alternancia de reacción |
| Balido de Chivito | Mixkit, «Little goat bleat» | `src/assets/audio/chivito-bleat.wav` (0,91 s) | Sonido de la celebración |
| Fondo | `fondo-medanos-source.png` | `src/assets/images/fondo-medanos.webp` | Fondo global |
| Insignias por POI | Lámina de referencia | `src/assets/images/badges/pois/*.png` | Parche bordado de cada lugar |
| Insignias por categoría | Diseño propio | `src/assets/images/badges/*.svg` | Respaldo neutro |

> El PNG del logo no tenía canal alfa: el damero estaba incrustado. El generador recorta el
> borde real, centra el badge en un lienzo transparente y aplica una máscara circular con un
> aro del mismo marrón del logo. No se redibuja el personaje.
>
> Las poses de celebración se derivan de la hoja de personaje con una matte local del fondo
> claro, decontaminación del borde y un reescalado Lanczos con enfoque moderado. Se generan a
> 3× del recorte original (1128–1170 px de ancho) para pantallas retina. La celebración rota una
> pareja de poses en cada instancia: una para la felicitación y otra para la revelación de la
> insignia. Se regeneran con `npm run brand:poses`; no requiere volver a recortar a mano.
>
> El balido es una versión recortada, filtrada y normalizada de «Little goat bleat» de Mixkit
> (id. 319), usada bajo la Mixkit Sound Effects Free License
> ([fuente](https://mixkit.co/free-sound-effects/goat/),
> [licencia](https://mixkit.co/license/#sfxFree)). Se reproduce a volumen 0,26 y forma parte de
> la aplicación; no se distribuye como recurso suelto.

Los iconos de `index.html` llevan un parámetro `?v=` para forzar la recarga del favicon en
navegadores que lo cachean de forma agresiva. Al regenerar los iconos hay que incrementar ese
valor en `projects/frontend/src/index.html`.

## 3. Paleta y superficies

Los tokens viven en `projects/frontend/src/styles.scss`:

| Token | Valor | Uso |
|---|---|---|
| `--ink` | `#2b1a13` | Texto principal |
| `--ink-soft` | `#5d4338` | Texto secundario |
| `--muted` | `#6f5b50` | Texto atenuado; 5,98:1 sobre `--paper` y 4,62:1 sobre `--sand` |
| `--paper` | `#fbf7ef` | Fondo base |
| `--cream` | `#f6ecdc` | Superficies cálidas |
| `--sand` | `#ead9bf` | Footer y separadores |
| `--terracotta` | `#b4532a` | Acción principal |
| `--gold` | `#d99a2b` | Acento, focos, insignias |
| `--gold-deep` | `#96630f` | Texto dorado con contraste |
| `--orange` | `#e8751f` | Acento cálido |
| `--navy` | `#1f2a44` | Vestimenta de Chivito, botones del chat |
| `--surface` | `rgba(255,252,246,.94)` | Tarjetas y paneles |
| `--scrollbar-thumb` | `#c9ae86` | Pulgar de las barras de desplazamiento |
| `--scrollbar-hover` | `#a98a63` | Pulgar de la barra al pasar el cursor |

Reglas:

- El dorado no se usa como color de texto pequeño sobre crema; para texto se usa
  `--gold-deep`.
- El fondo nunca es el único portador de información.
- Las tarjetas densas mantienen superficie opaca o translúcida para conservar contraste.
- Las barras de desplazamiento son delgadas (9 px, con 5 px visibles de pulgar beige) y de
  riel transparente; Firefox usa `scrollbar-width: thin` con el mismo color.

### 3.1 Correo transaccional

Los correos usan los mismos tokens, pero con una composición editorial propia:

- Tarjeta de 600 px sobre `--cream`, borde `--sand` y titular en Georgia.
- Panorama de Médanos a todo el ancho, fundido a `--cream`, con la tarjeta superpuesta; el
  fondo se inserta como imagen para que Gmail lo muestre sin depender de CSS.
- Emblema ilustrado de FalconSync de 112 px (96 px en móvil), con transparencia, incrustado
  por CID para que Gmail lo muestre sin depender de una URL pública.
- Una sola acción principal, botón terracota y enlace de respaldo copiable.
- Pie con Términos, Privacidad, Cookies, contacto y “FalconSync · Demostración académica”.
- Sin fuentes externas, imágenes remotas, JavaScript ni píxeles de seguimiento.

El sistema completo, los quince principios y los criterios de aceptación están en
[`DISENO-UX.md`](./DISENO-UX.md). Los recursos de correo se regeneran con
`npm --prefix projects/backend run mail:assets` y la vista previa con
`npm --prefix projects/backend run mail:preview`.

## 4. Fondo responsive

- Escritorio: `center bottom / cover`, con overlay crema graduado.
- Móvil (`max-width: 640px`): `100% auto` y `center bottom`, para que el cartel de Médanos no
  se corte; el contenido queda sobre una base crema.
- El correo reutiliza el paisaje como panorama de 1400 px fundido a `--cream`; no usa
  `background-image`, sino una imagen CID, para conservar la compatibilidad con Gmail.
- La capa es `position: fixed`, `pointer-events: none` y `z-index: -1` dentro de
  `.app-shell` con `isolation: isolate`; no intercepta clics ni scroll.
- El panel de filtros del mapa usa un gradiente translúcido (74 % arriba, 52 % abajo) con
  desenfoque de 12 px para integrarse con el paisaje sin perder legibilidad. Si el navegador no
  admite `backdrop-filter`, cae a una superficie opaca al 94 %.
- En impresión se desactiva.

### 4.1 Barra de navegación y carga

- La barra es una superficie crema translúcida con `backdrop-filter`, borde cálido y sombra
  suave. El elemento sticky es `app-site-header` —no la barra interna— porque su contenedor
  abarca toda la página; así permanece visible durante el desplazamiento. Al hacer scroll
  oscurece el fondo y gana sombra, sin animar altura ni padding.
- La marca queda centrada. Los enlaces públicos van a la izquierda; las áreas por rol y la
  cuenta, a la derecha. El CTA principal usa terracota y un círculo de flecha.
- En móvil se sustituye por una marca compacta y una hoja `<dialog>` a pantalla completa
  con filas de 48 px, cierre visible, Escape, clic en fondo y retorno de foco.
- El skeleton de arranque se pinta desde `index.html` antes de Angular, con retardo visual
  para evitar parpadeos y `role="status"` oculto. Las vistas usan `PageSkeletonComponent`
  con variantes por tipo de contenido. El brillo se desplaza con `transform`, no con
  `background-position`.
- Las animaciones se limitan a `transform` y `opacity`; no se animan `width`, `height`,
  `padding`, `top` ni otras propiedades de layout. Las transiciones de estado que solo
  cambian color o sombra se mantienen puntuales y con propiedades explícitas.
- `prefers-reduced-motion` desactiva shimmer, desplazamientos y transiciones no esenciales.
- El contenido editorial del catálogo abre con un hero de una columna: título, entradilla y CTA,
  sin *kicker*, tarjeta ni imagen decorativa. No se usan degradados decorativos ni imágenes sin
  crédito.
- No se añaden colores nuevos al sistema: se reutilizan `--paper`, `--cream`, `--line`, `--ink`,
  `--terracotta` y `--gold`. El icono de Telegram conserva su azul de marca (`#229ED9`) dentro de
  un círculo blanco.

### 4.2 Ficha de lugar

La ficha pública `/lugares/:slug` se lee como una hoja de campo apoyada sobre el paisaje; no es
una sucesión de tarjetas. La portada —categoría, título, insignia, entradilla y acciones— y la
lámina principal quedan sobre el fondo de Médanos; la hoja solo cubre el registro textual.

- **Portada:** el H1 conserva su escala (2,2–4,3 rem). La insignia del lugar va después del H1,
  absoluta arriba a la derecha en escritorio y tableta, y como fila de 64 px con leyenda en móvil.
  La entradilla mide 1,15–1,25 rem/1,55 y la dirección 1 rem.
- **Hoja de lectura:** translúcida al 84 % (`rgb(251 247 239 / 84%)`) para que el paisaje se
  perciba sin perder contraste; borde `--line`, radio 20 px y sombra baja; padding
  `clamp(1.25rem, 3.5vw, 2.5rem)`. La prosa usa 1,125–1,25 rem/1,7, con medida de 38 rem
  (~65 caracteres) y `text-wrap: pretty`.
- **Secciones:** H2 de 1,75–2 rem/1,25; 3 rem de separación total y una regla fina
  `rgba(220, 199, 169, 0.6)` entre ellas. Los hechos conservan viñetas terracota.
- **Cédula de datos:** aside de 18 rem, crema translúcida al 92 %
  (`rgb(246 236 220 / 92%)`), borde `--line`, radio 16 px y padding 1,25 rem. Los datos usan
  `<dl>`; `dt` 0,875 rem/800 y `dd` 1 rem/1,55. Las etiquetas son una lista de 0,9375 rem. El
  check-in es secundario: botón ghost con borde terracota, separado por una regla y con su nota.
  El módulo 360 usa el mismo papel al 94 %.
- **Una sola acción principal:** «Compartir este lugar» es el único `button--primary` de la
  ficha. «Ver ubicación», el check-in, «Explorar en el mapa» y la audioguía son ghost con borde
  terracota. En móvil la historia va antes de la cédula y el check-in cierra la página.
- **Créditos:** los pies de foto son cintas de papel de 0,9375 rem, con borde `--line` y radio
  10 px, para que el crédito no quede sobre la imagen.
- **Foco:** en esta ficha se usa un anillo dorado de 3 px con contorno interior de tinta
  (`box-shadow: 0 0 0 2px var(--ink)`). El dorado solo no alcanza 3:1 sobre papel; la combinación
  conserva la identidad y cumple el contraste. No se globaliza.
- **Breakpoints:** a 1099 px o menos, una columna con hoja de 42 rem centrada; a 760 px o menos,
  insignia en fila; a 480 px o menos, acciones a ancho completo. El aside sticky pasa a estático
  si la ventana mide 600 px de alto o menos.
- **Mínimos:** ningún texto informativo baja de 0,9375 rem (15 px); las etiquetas usan 0,875 rem
  (14 px); el cuerpo de la cédula, 1 rem; la prosa, 1,125 rem. No se añaden colores ni fuentes.

## 5. Chivito en el chat

- Nombre visible: **Chivito**.
- Rol: **Guía turístico de FalconSync**.
- Avatar en el encabezado y junto a los mensajes del asistente turístico.
- El modo técnico se rotula **Apoyo técnico** y no usa el avatar de Chivito.
- El estado vacío incluye saludo y sugerencias; el indicador de espera dice «Chivito está
  pensando…».
- El chat reutiliza el RAG existente por HTTP. No hay LLM generativo externo ni WebSocket.
- Las respuestas conservan sus citas internamente y las muestran solo cuando la persona las
  solicita; si el tema es ambiguo, Chivito pregunta a cuál respuesta se refiere.
- El hilo turístico mantiene hasta seis respuestas durante 24 horas desde la última actividad
  para resolver referencias posteriores; el usuario ve este aviso antes de iniciar el chat.
- La personalidad no altera hechos ni se añade información que no esté respaldada.

## 6. Celebración del check-in

Flujo:

1. El usuario escanea el QR y el frontend envía `POST /api/check-ins`.
2. El backend valida token, publicación, geocerca y duplicados.
3. El backend registra el check-in y otorga la insignia de forma idempotente.
4. El frontend recibe `201` con `achievementsAwarded`.
5. Solo si hay una insignia nueva se abre el diálogo de celebración.
6. Chivito sube desde abajo en 360 ms con desaceleración y un asentamiento de ~1,6 %; suena
   un balido suave y el bocadillo aparece con un pop de 320 ms. Después mantiene un idle de
   3,2 s, sale y vuelve a entrar con la insignia propia del POI, su categoría y el lugar
   visitado.
7. «Saltar animación» lleva al estado final; «Ver mis insignias» navega al perfil;
   «Seguir explorando» cierra y devuelve el foco a la confirmación inline.
8. El botón del altavoz silencia o reactiva el balido y guarda la preferencia en
   `localStorage` (`falconsync.celebration-sound`).

La secuencia completa dura ~6,5 s: 360 ms de entrada, 2400 ms de felicitación, 300 ms de
salida, 180 ms de pausa, 360 ms de reentrada y 2900 ms de revelación.

Estados:

| Caso | Resultado |
|---|---|
| Check-in válido con insignia nueva | Celebración + insignia inline |
| Check-in válido sin insignia nueva | Confirmación inline, sin celebración |
| QR inválido o expirado | Error, sin celebración |
| Fuera de geocerca | Error con distancia y radio, sin celebración |
| Duplicado | Error, sin celebración |
| Usuario no autenticado | Guard redirige a login |
| Error de red/backend | Error accionable, sin celebración |
| Doble clic | El botón se bloquea y el backend es idempotente |
| Respuesta tardía | Se ignora si el componente ya cambió de estado |

Accesibilidad:

- `role="dialog"`, `aria-modal="true"` y `aria-labelledby`.
- Foco inicial en «Saltar animación»; al terminar pasa a «Seguir explorando». Tab queda
  atrapado; Escape y clic en el fondo cierran.
- Una región `aria-live="polite"` anuncia la insignia ganada.
- El foco vuelve a la confirmación inline.
- El botón de sonido tiene etiqueta dinámica, `aria-pressed` y estado visible con icono;
  apagarlo detiene el audio en curso.
- El balido se reproduce a volumen bajo (0,26), solo en las dos apariciones animadas y nunca
  con `prefers-reduced-motion`.
- `prefers-reduced-motion` muestra el estado final estático, sin entrada, salida, idle ni
  confeti.
- La insignia no depende solo del color: tiene imagen, nombre y categoría textual.

## 7. Insignias por POI y respaldo

`UserAchievement.image` puede ser `null` en registros de lugar. La UI resuelve primero el
parche bordado por `sourceSlug` mediante `poiBadgeAsset()`; las 25 insignias activas viven en
`src/assets/images/badges/pois/`. Solo si el slug no está mapeado o la imagen falla se usa el
medallón de la categoría real (`architecture`, `monument`, `nature`, `religious`, `urban`,
`museum`, `viewpoint`, `commerce`, `service`, `adventure` o `default`). No se modifica la base
de datos ni se inventan nombres, y nunca se reutiliza la insignia de otro POI.

El 2026-11-30 se añadieron `plaza-bicentenario.png`, `piedra-de-san-martin.png` y
`virgen-de-santa-ana-de-coro.png`. La primera sustituye visualmente a la antigua insignia de
Paseo Independencia; `paseo-independencia` se conserva como alias de `sourceSlug` para no romper
insignias históricas.

## 8. Verificación

| Comprobación | Comando / evidencia |
|---|---|
| Generación reproducible | `npm --prefix projects/frontend run brand:assets` y `brand:poses` |
| Tests de frontend | `npm run test:frontend` |
| Build | `npm run build` |
| Tests de backend | `npm run test:backend` (requiere MongoDB; todas las suites usan el replica set de un nodo en 27018) |
| E2E identidad | `npm run e2e -- e2e/identidad.spec.ts e2e/brand.spec.ts e2e/guia.spec.ts` → 9/9 aprobadas (2026-11-26) |
| E2E check-in | `npm run e2e -- e2e/coro-aventura.spec.ts` → 6/6 aprobadas, incluida la celebración y la ausencia de modal en duplicados (2026-11-26) |
| E2E navegación y carga | `npm run e2e -- e2e/navigation.spec.ts e2e/loading.spec.ts e2e/registro.spec.ts` → 8/8 aprobadas (2026-11-26) |
| E2E catálogo enriquecido | `npm run e2e -- e2e/lugares.spec.ts` → 4/4 aprobadas: 25 insignias cargadas, búsqueda, filtros, galería, compartir y móvil (2026-11-30) |
| Tests frontend con insignias | `npm run test:frontend` → 121/121 aprobadas (2026-11-27) |
| Build con insignias | `npm run build` → correcto (2026-11-27) |
| E2E celebración | `npm run e2e -- e2e/coro-aventura.spec.ts e2e/perfil.spec.ts` → 9/9 aprobadas; foco, fases y PNG por POI verificados (2026-11-27) |
| Movimiento de celebración | Playwright ad hoc en Edge → entrada de 360 ms asentada, idle de 3,2 s y pop de 320 ms; sin desborde a 390 px (2026-11-27) |
| Sonido de celebración | Playwright ad hoc en Edge → reproducción tras gesto a volumen 0,26; el botón pausa el audio y conserva la preferencia (2026-11-27) |
| Verificación completa | `npm run verify` → backend 190, frontend 111, build y 42 E2E aprobadas + 6 omitidas por corpus RAG (2026-11-26) |
| E2E con corpus RAG | `npm run e2e:rag` → 47 aprobadas + 1 omitida esperada; incluye los 25 lugares (2026-11-30) |

Capturas: `projects/frontend/test-results/brand-header-desktop.png`,
`brand-header-mobile.png`, `navigation-mobile-menu.png`, `navigation-1024.png`,
`navigation-768.png`, `registro-desktop.png`, `registro-mobile.png` y las que genere la
suite E2E.

## 9. Pendientes

- Registrar autoría, licencia y permiso de publicación de las tres imágenes aportadas.
- Validar el balido y el control de silencio en Safari/iOS y en lectores de pantalla reales.
- Si se exige una imagen persistida por insignia, añadir un backfill no destructivo; hoy el
  medallón de categoría es un respaldo de presentación.
- Un LLM conversacional o WebSocket requeriría una decisión y un ADR nuevos.
