# Wireframes y mapa de navegación — FALCONSYNC

> **Anexo técnico.** Documento de detalle subordinado a [`../PRODUCTO.md`](../PRODUCTO.md). Se conserva por precisión técnica; si hay contradicción, prevalece el canónico y se corrige este anexo.


| Campo | Valor |
|---|---|
| Versión | 1.1-draft |
| Fecha | 2026-11-28 |
| Estado | Diseño de Fase 1; **propuesto, no implementado**. Los wireframes son de baja fidelidad. |
| Autoridad | [`PLAN-IMPLEMENTACION.md`](../archivo/PLAN-IMPLEMENTACION.md), [`REQUISITOS.md`](../REQUISITOS.md), [`RBAC.md`](./RBAC.md) |
| Documentos relacionados | [`CASOS-USO.md`](./CASOS-USO.md), [`MODELO-DATOS.md`](./MODELO-DATOS.md), [`EVENTOS-TIEMPO-REAL.md`](../archivo/EVENTOS-TIEMPO-REAL.md), [`360.md`](./360.md), [`openapi.yaml`](../openapi.yaml) |

> Estos esquemas describen la interfaz objetivo, no pantallas existentes. La SPA actual solo
> implementa mapa, catálogo, ficha, autenticación, perfil, check-in y el panel `/admin`. Las
> rutas marcadas como **propuesta** no están registradas en `app.routes.ts`.

## 1. Principios de interfaz

1. **El servidor decide.** Un guard de Angular mejora la experiencia; la capacidad se valida
   en la API. Ocultar un botón no sustituye la autorización.
2. **Un flujo, una decisión.** Cada pantalla muestra la acción principal y el estado actual;
   las acciones destructivas o irreversibles exigen confirmación y motivo.
3. **Estado visible.** Carga, vacío, error, sin permiso, sin conexión y reintento tienen un
   componente y un texto propios.
4. **Conservación no es diagnóstico ciudadano.** Un reporte se presenta como “aviso”; una
   inspección, como “actuación técnica verificada”.
5. **Evidencia privada.** Las miniaturas de evidencia no se sirven por URL pública; se piden
   al endpoint autenticado y el acceso queda auditado.
6. **Accesibilidad desde el wireframe.** Foco visible, etiquetas, orden de tabulación, texto
   alternativo, contraste y movimiento reducido se diseñan antes de programar.
7. **Móvil primero en campo.** El inspector usa tableta o teléfono; las acciones frecuentes
   quedan al alcance del pulgar y no dependen de `hover`.

## 2. Mapa de navegación

### 2.1 Rutas públicas y de turista

| Ruta | Pantalla | Acceso | Estado |
|---|---|---|---|
| `/` | Mapa y buscador de POI | Público | Existente |
| `/lugares` | Catálogo | Público | Existente |
| `/lugares/:slug` | Ficha del POI, conservación y 360 | Público | Existente; incluye panoramas publicados |
| `/panoramas` | Galería de visitas 360 publicadas | Público | Implementada |
| `/panoramas/:id` | Visor 360 con hotspots y fallback | Público | Implementada |
| `/asistente` | Guía turística con citas | Público con rate limit | Propuesta |
| `/login`, `/registro` | Autenticación | Visitante | Existente |
| `/perfil` | Perfil y check-ins | `user` autenticado | Existente |
| `/reportes` | Mis reportes del personal y creación | `report.read.own` | Implementada |
| `/reportes/:id` | Detalle del reporte propio | Dueño o inspector | Implementada |
| `/evidencias` | Reportes abiertos del personal para aportar evidencia | `report.evidence.contribute` | Implementada |
| `/evidencias/:id` | Resumen seguro y formulario de aporte | `report.evidence.contribute` | Implementada |
| `/notificaciones` | Centro de notificaciones | `notification.read.own` | Propuesta |
| `/acceso-denegado` | Sin permiso | Autenticado | Existente |

### 2.2 Rutas internas

| Ruta | Pantalla | Acceso | Estado |
|---|---|---|---|
| `/inspecciones` | Bandeja de triaje e inspecciones | `inspector` con capacidad | Propuesta |
| `/inspecciones/:id` | Detalle, hallazgos, evidencia e intervenciones | Inspector asignado o revisor | Propuesta |
| `/inspecciones/:id/revisar` | Revisión y cierre | `inspection.review` / `inspection.close` | Propuesta |
| `/admin` | Panel administrativo | `admin` | Existente |
| `/admin/usuarios` | Cuentas, rol, estado y sesiones | `admin` | Existente |
| `/admin/poi` | POI | `admin` | Existente |
| `/admin/auditoria` | Auditoría | `admin` | Existente |
| `/admin/fuentes` | Registro de fuentes RAG | `source.manage` | Propuesta |
| `/admin/panoramas` | Inventario, alta, aprobación, publicación y archivo 360 | `panorama.manage` (admin) | Implementada |
| `/admin/activos` | Catálogo técnico y edición versionada | `asset.edit` (admin) | Implementada |
| `/admin/activos/:id/editar` | Ficha técnica, motivo e historial de versiones | `asset.edit` (admin) | Implementada |
| `/contenido` | Mesa editorial del historiador | `content.edit` / `content.review` | Implementada |
| `/contenido/reportes` | Cola de reportes histórico-documentales | `historical.report.create` / `historical.report.review` | Implementada |
| `/contenido/reportes/:id` | Detalle y revisión de un reporte documental | Autor o historiador revisor | Implementada |

El catálogo patrimonial no tiene pantalla de alta: `GET /api/heritage-assets` es de solo
lectura y los activos se cargan con `seedHeritageAssets.js` o un importador oficial. La ruta
`/curaduria/panoramas` se retiró; la curaduría 360° vive en `/admin/panoramas`.

`/admin` no aloja la consola de inspección. La separación `/admin` y `/inspecciones` es la
decisión D-13, aún pendiente de aprobación formal; este documento la asume como propuesta.

### 2.3 Navegación por rol

```text
Visitante
  ├── Mapa / Lugares / Ficha
  ├── Panoramas 360
  ├── Guía turística
  └── Iniciar sesión / Registrarse

Turista (user)
  ├── Todo lo público
  ├── Aportar evidencia
  ├── Notificaciones
  └── Perfil / Check-ins

Inspector
  ├── Bandeja de reportes
  ├── Bandeja de inspecciones
  ├── Detalle de inspección
  ├── Evidencia autorizada
  ├── Asistente técnico
  └── Notificaciones

Historiador
  ├── Mesa editorial (`/contenido`): propuestas, revisión y fuentes
  ├── Consulta del asistente técnico
  └── Fuentes en solo lectura

Administrador
  ├── Panel
  ├── POI
  ├── Cuentas y sesiones
  ├── Auditoría
  ├── Fuentes RAG
  ├── Panoramas 360 (crear, aprobar, publicar, archivar e inspección)
  └── Catálogo patrimonial (consulta; alta por seed/importación)
```

## 3. Componentes transversales

| Componente | Uso | Reglas |
|---|---|---|
| `AppHeader` | Navegación pública | Barra flotante sticky, marca centrada, áreas por rol y menú de cuenta. Enlace activo con `aria-current`; hoja móvil con foco atrapado, Escape y retorno de foco. |
| `RoleBadge` | Rol visible | Texto, no solo color; usa la etiqueta visible del rol. |
| `ConservationBadge` | Estado público | “Buen estado”, “Estado regular”, “Estado deficiente” o “Sin inspección verificada”; incluye fecha. |
| `StatePanel` | Carga, vacío, error | Skeleton con `aria-busy` y estado textual oculto para carga; `role="alert"` para error; acción de reintento. |
| `ConfirmDialog` | Acciones críticas | `<dialog>` nativo, foco atrapado, Escape, motivo obligatorio cuando aplique. |
| `ReauthDialog` | Rol, estado, revocación | Pide contraseña actual; nunca la conserva tras cerrar. |
| `EvidenceThumb` | Evidencia privada | Carga autenticada; sin URL pública; texto alternativo genérico. |
| `Timeline` | Historial | Orden cronológico; estado y actor; no edita el pasado. |
| `Toast` | Resultado efímero | `aria-live="polite"`; no sustituye el mensaje persistente de error. |
| `RealtimeStatus` | Conexión Socket.IO | “En vivo”, “Reconectando…”, “Sin conexión”; no bloquea la navegación. |
| `Pagination` | Listas | Página, total y `hasMore`; conserva filtros en la URL. |
| `EmptyState` | Lista vacía | Explica por qué está vacía y cuál es el siguiente paso. |

## 4. Wireframes

### W-01 — Mapa y buscador (público)

```text
┌──────────────────────────────────────────────────────────────┐
│ FALCONSYNC   Mapa   Lugares   360   Asistente   [Ingresar]  │
├──────────────────────────────────────────────────────────────┤
│ Buscar lugar, categoría o tema…                    [Filtros] │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│                 [ Mapa de Coro con marcadores ]              │
│                                                              │
│   ┌────────────────────────────┐                             │
│   │ Catedral de Coro           │  ← tarjeta al seleccionar   │
│   │ Religioso · Centro         │                             │
│   │ Conservación: sin verificar│                             │
│   │ [Ver ficha]  [Visita 360]  │                             │
│   └────────────────────────────┘                             │
└──────────────────────────────────────────────────────────────┘
```

Reglas:

- El marcador no usa color como único indicador de estado.
- La tarjeta muestra “Sin inspección verificada” mientras no exista proyección.
- “Visita 360” solo aparece si hay un panorama publicado para ese POI.
- En móvil, la tarjeta se convierte en hoja inferior y el mapa conserva el contexto.

### W-01b — Catálogo «Explorar lugares» (público)

```text
┌──────────────────────────────────────────────────────────────┐
│ Explora los lugares de Coro                                  │
│ Conoce la historia, los detalles…                            │
│ [Escanear el QR de un lugar]                                 │
├──────────────────────────────────────────────────────────────┤
│ Encuentra tu próximo lugar              25 de 25 lugares     │
│ [Buscar nombre o contenido] [Categoría] [Zona] [Limpiar]     │
├──────────────────────────────────────────────────────────────┤
│ [Foto]  Catedral de Coro      [Foto]  Casa del Sol           │
│         ● Religioso · 1771            ● Arquitectura civil   │
│         Resumen breve…                 Resumen breve…        │
│         Casco histórico   Leer historia →                    │
└──────────────────────────────────────────────────────────────┘
```

Reglas:

- El hero es editorial y sin *kicker* ni imagen decorativa: título, entradilla y CTA.
- Cada tarjeta tiene un único enlace real: el título extiende su área clicable a toda la
  tarjeta mediante un overlay. La imagen y «Leer historia» son presentación, no enlaces
  duplicados.
- La tarjeta muestra un punto de color por categoría —siempre acompañado del texto de la
  categoría—, el periodo histórico y el circuito; «Leer historia» se alinea al pie.
- La búsqueda ignora mayúsculas y tildes y recorre título, descripción, `whatIs`, periodo,
  dirección, etiquetas y circuitos.
- Los filtros de categoría y circuito se combinan; el contador y el estado vacío usan
  `role="status"`/`aria-live`.
- Si no hay resultados, se explica y se ofrece «Ver todos los lugares».
- En móvil los filtros se apilan en una columna y las tarjetas mantienen una sola columna.

### W-02 — Ficha del POI con conservación y 360

```text
┌──────────────────────────────────────────────────────────────┐
│ ← Explorar otros lugares                                     │
│ Religioso · Periodo colonial                                 │
│ Catedral de Coro                                             │
│ Resumen histórico…                                           │
│ Dirección…                                                   │
│ [Compartir] [Ver ubicación en el mapa]                       │
├──────────────────────────────────────────────────────────────┤
│ [ Imagen principal ]                                         │
│ Autoría · Licencia · Ver original                            │
├──────────────────────────────────────────────────────────────┤
│ Galería: [foto 2] [foto 3] … con crédito por imagen          │
├───────────────────────────────────────────┬──────────────────┤
│ Qué es este lugar                         │ Datos del lugar  │
│ …                                         │ Conservación:    │
│                                           │ [Sin inspección  │
│ Historia                                  │  verificada]     │
│ …                                         │ Ficha revisada:  │
│                                           │ 26/11/2026       │
│ Detalles de interés                       │ Temas…           │
│ …                                         │                  │
│                                           │                  │
│ Información para tu visita                │                  │
│ …                                         │                  │
│ [Ver visita 360°]  [Reportar un daño]     │                  │
│                                           │                  │
│ Fuentes históricas y lecturas             │                  │
│ Contenido revisado el …                   │                  │
└───────────────────────────────────────────┴──────────────────┘
```

Reglas:

- “Reportar un daño” exige sesión; si no hay, redirige a `/login` con `returnUrl`.
- La insignia de conservación solo aparece con inspección cerrada y revisada. Si no,
  “Sin inspección verificada”.
- La ficha no muestra identidad del inspector, evidencia, GPS exacto ni notas internas.
- La sección 360 se enlaza a `/panoramas/:id` y conserva el retorno a la ficha.
- «Compartir» usa Web Share API; si no existe, copia el enlace al portapapeles y lo anuncia
  con `role="status"`. Las fuentes muestran solo el dominio visible, con enlace externo.
- La galería solo usa imágenes locales con crédito; si una falla, se oculta y la portada
  conserva el fallback.
- La fecha de revisión se formatea en UTC para no desplazarse un día según la zona horaria.
- La ficha usa una hoja de lectura translúcida después de la portada: prosa de 18–20 px y 38 rem
  (~65 caracteres), auxiliares de 14–15 px y una sola acción principal («Compartir»). El
  check-in es secundario y, en móvil, cierra la ficha; la historia va antes de la cédula de
  datos. La insignia del lugar se coloca después del H1 y los créditos usan cintas de papel.
- El foco local usa anillo dorado + contorno de tinta para no depender del dorado solo (2,28:1
  sobre papel); no modifica el foco global.

### W-03 — Crear reporte (personal autorizado)

```text
┌──────────────────────────────────────────────────────────────┐
│ ← Volver                    Reportar un daño                 │
│ Lugar: Catedral de Coro (o activo seleccionado)              │
├──────────────────────────────────────────────────────────────┤
│ 1. ¿Qué observas?                                            │
│    ( ) Estructura   ( ) Humedad   ( ) Grietas               │
│    ( ) Pérdida de material   ( ) Vandalismo   ( ) Otro       │
│                                                              │
│ 2. Descripción *                                             │
│    ┌──────────────────────────────────────────────────────┐  │
│    │ Describe el daño y su ubicación aproximada…          │  │
│    └──────────────────────────────────────────────────────┘  │
│    0 / 2000                                                  │
│                                                              │
│ 3. Fecha y ubicación                                         │
│    Capturado: [13/11/2026 10:30]  Precisión: ±8 m           │
│    [Usar mi ubicación]  (opcional)                           │
│                                                              │
│ 4. Fotos (opcional, máximo 10)                               │
│    [ + Añadir foto ]  [miniatura] [miniatura]                │
│    Formatos: JPEG, PNG o WebP · máx. 10 MB cada una          │
│                                                              │
│ Aviso: tu reporte no es un diagnóstico ni cambia el estado   │
│ público hasta que un inspector lo revise.                    │
│                                                              │
│                              [Cancelar]  [Enviar reporte]    │
└──────────────────────────────────────────────────────────────┘
```

Estados:

| Estado | Comportamiento |
|---|---|
| Envío | Botón deshabilitado, `aria-busy="true"`, no se duplica el POST. |
| Éxito | `201`; muestra folio, estado “Recibido” y enlace a “Mis reportes”. |
| Error de validación | Errores junto al campo y resumen con `role="alert"`. |
| Sin conexión | Conserva el borrador local; no promete envío. |
| Evidencia rechazada | Explica el motivo (tipo, tamaño, cuarentena) sin borrar el resto del formulario. |

### W-04 — Mis reportes del personal

```text
┌──────────────────────────────────────────────────────────────┐
│ Mis reportes                                  [+ Nuevo reporte]│
│ Filtros: [Todos ▾] [Fecha ▾]                                 │
├──────────────────────────────────────────────────────────────┤
│ Folio     Lugar              Categoría   Estado     Fecha     │
│ R-00124   Catedral de Coro   Humedad     Recibido   13/11     │
│ R-00119   Plaza Bolívar      Grietas     En revisión 08/11    │
│ R-00101   Museo…             Vandalismo  Rechazado  01/11     │
├──────────────────────────────────────────────────────────────┤
│ Mostrando 1–20 de 3                        [Anterior] [Sigu.]│
└──────────────────────────────────────────────────────────────┘
```

Reglas:

- Solo el personal autorizado accede; el turista se redirige a `/acceso-denegado`.
- Solo aparecen reportes propios; la API filtra por `reporterId`.
- El estado se muestra con texto e icono, no solo color.
- Un reporte rechazado muestra el motivo de forma comprensible.
- El detalle conserva el historial y la evidencia autorizada.

### W-04b — Aportar evidencia (turista)

```text
┌──────────────────────────────────────────────────────────────┐
│ Aportar evidencia                                            │
│ Colabora con el equipo de conservación.                      │
├──────────────────────────────────────────────────────────────┤
│ Reportes abiertos del equipo                                 │
│ ┌──────────────────────────────────────────────────────────┐ │
│ │ Casa de la fachada norte          [Recibido]             │ │
│ │ Humedad · 28/11/2026 · 2 de 10 evidencias                │ │
│ │ Humedad ascendente en la fachada norte.                  │ │
│ │                              [Aportar evidencia]          │ │
│ └──────────────────────────────────────────────────────────┘ │
│ ...                                                          │
└──────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────┐
│ Reporte del equipo · Casa de la fachada norte   [Recibido]   │
│ Humedad · 28/11/2026 · Evidencia aportada: 2 de 10           │
│ Descripción del daño reportado.                              │
│ Sin identidad del reportante, GPS ni notas internas.         │
├──────────────────────────────────────────────────────────────┤
│ Adjuntar evidencia                                           │
│ Motivo: [________________________________________]           │
│ Archivo: [Seleccionar archivo] JPEG, PNG, WebP o PDF · 10 MB │
│                                  [Adjuntar evidencia]         │
└──────────────────────────────────────────────────────────────┘
```

Reglas:

- El enlace “Aportar evidencia” es directo en la cabecera y en el menú móvil; no vive
  dentro de “Áreas”.
- Solo se listan reportes `received`, `triaged`, `accepted` o `converted` de historiadores e
  inspectores activos.
- El turista nunca ve la identidad del reportante, el GPS exacto, las notas de triaje ni la
  evidencia existente.
- Tras el escaneo de seguridad, la evidencia se asocia directamente al reporte.
- Si el reporte alcanza 10 evidencias, el botón de aporte se deshabilita y la API responde
  `409 EVIDENCE_LIMIT_REACHED`.

### W-05 — Bandeja del inspector

```text
┌──────────────────────────────────────────────────────────────┐
│ Inspecciones        [Reportes por triar (3)] [Mis tareas (5)]│
├──────────────────────────────────────────────────────────────┤
│ Buscar por activo, folio o inspector…                        │
│ Filtros: [Estado ▾] [Tipo ▾] [Fecha ▾]                       │
├──────────────────────────────────────────────────────────────┤
│ Prioridad  Activo              Estado        Asignado  Fecha │
│ ● Alta     Catedral de Coro    Por triar     —         13/11 │
│ ● Media    Casa…               Planificada   A. Pérez 12/11 │
│ ● Baja     Plaza Bolívar       En revisión   M. Díaz  10/11 │
├──────────────────────────────────────────────────────────────┤
│ [Abrir]  [Tomar]  [Asignar]                                  │
└──────────────────────────────────────────────────────────────┘
```

Reglas:

- “Por triar” y “Mis tareas” son vistas separadas; no mezclan reportes con inspecciones.
- La prioridad es una señal de triaje, no una severidad confirmada.
- Un inspector no ve evidencia de un reporte que no le corresponde.
- La bandeja se actualiza por Socket.IO, pero siempre se puede recargar por API.

### W-06 — Detalle de inspección

```text
┌──────────────────────────────────────────────────────────────┐
│ ← Bandeja        Inspección INS-0042        [Estado: En curso]│
│ Activo: Catedral de Coro · Tipo: Seguimiento · Inspector: A. │
│ Origen: Reporte R-00124 · Inicio: 13/11/2026 09:10           │
├──────────────────────────────────────────────────────────────┤
│ [Resumen] [Hallazgos (4)] [Evidencia (6)] [Intervenciones]   │
│ [Historial]                                                   │
├──────────────────────────────────────────────────────────────┤
│ Alcance                                                       │
│ Inspección visual de fachada y cubierta…                      │
│                                                               │
│ Hallazgos                                                     │
│ ┌───────────────────────────────────────────────────────────┐ │
│ │ H-01  Humedad ascendente   Propuesta: Alta   [Confirmar]  │ │
│ │ H-02  Grieta longitudinal  Propuesta: Media  [Confirmar]  │ │
│ │ H-03  Vegetación           Propuesta: Baja   [Descartar]  │ │
│ └───────────────────────────────────────────────────────────┘ │
│ [+ Añadir hallazgo]                                           │
│                                                               │
│ Evidencia                                                     │
│ [miniatura] [miniatura] [miniatura]  [Subir evidencia]        │
│                                                               │
│ Intervenciones                                                │
│ I-07 Reparación de cubierta · Aprobada · [Ver]                │
│                                                               │
│ [Guardar borrador] [Enviar a revisión]                        │
└──────────────────────────────────────────────────────────────┘
```

Reglas:

- “Enviar a revisión” exige al menos un hallazgo o “Sin hallazgos” declarado.
- La evidencia se muestra como miniatura autenticada, nunca como URL pública.
- “Confirmar” y “Descartar” son acciones del revisor, no del inspector que propuso.
- El historial es de solo lectura; una corrección se registra como evento nuevo.
- En móvil, las pestañas se convierten en acordeones y las acciones críticas quedan fijas
  al pie, sin tapar el contenido.

### W-07 — Revisión y cierre

```text
┌──────────────────────────────────────────────────────────────┐
│ Revisar inspección INS-0042                                  │
│ Inspector: A. Pérez · Revisor: M. Díaz                       │
├──────────────────────────────────────────────────────────────┤
│ Resultado de la inspección *                                 │
│ ( ) Buen estado   (•) Estado regular   ( ) Estado deficiente │
│                                                              │
│ Hallazgos                                                    │
│ H-01 Humedad   [Confirmar severidad: Alta ▾]  [Descartar]    │
│ H-02 Grieta    [Confirmar severidad: Media ▾] [Descartar]    │
│ H-03 Vegetación [Descartar]  Motivo: [____________________]  │
│                                                              │
│ Notas de revisión *                                          │
│ ┌──────────────────────────────────────────────────────────┐ │
│ │ …                                                        │ │
│ └──────────────────────────────────────────────────────────┘ │
│                                                              │
│ Regla de cierre                                              │
│ ✓ H-01 tiene intervención verificada                         │
│ ✗ H-02 requiere intervención y aún no está verificada        │
│   Justificación excepcional: [___________________________]   │
│                                                              │
│ [Devolver al inspector]  [Aprobar revisión]  [Cerrar]        │
└──────────────────────────────────────────────────────────────┘
```

Reglas:

- “Aprobar revisión” y “Cerrar” son pasos distintos; el cierre exige la regla satisfecha.
- Si falta una intervención verificada, el botón “Cerrar” se deshabilita y explica por qué.
- La justificación excepcional exige motivo y queda auditada.
- El revisor no puede ser el inspector; la UI lo advierte antes de abrir el diálogo.

### W-08 — Evidencia privada

```text
┌──────────────────────────────────────────────────────────────┐
│ Evidencia EV-0091                          [Cerrar]           │
│ Inspección INS-0042 · Hallazgo H-01 · JPEG · 2.4 MB          │
│ SHA-256: 9f2c…a71  · Analizada: 13/11/2026 09:22             │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│                  [ Imagen privada ]                          │
│                                                              │
├──────────────────────────────────────────────────────────────┤
│ Motivo del acceso *  [Inspección asignada_____________]      │
│ [Descargar]                                                  │
│ Este acceso queda registrado con tu usuario, fecha y motivo. │
└──────────────────────────────────────────────────────────────┘
```

Reglas:

- El visor pide `purpose` antes de descargar; el servidor lo exige.
- Si el hash no coincide, se muestra “No se pudo verificar la integridad” y no se entrega.
- Si la evidencia está en cuarentena, no se muestra la imagen.
- El administrador no descarga binarios por su rol; solo metadatos y auditoría.

### W-09 — Notificaciones y estado de conexión

```text
┌──────────────────────────────────────────────────────────────┐
│ Notificaciones                            [Marcar todas leídas]│
│ Estado: ● En vivo                                            │
├──────────────────────────────────────────────────────────────┤
│ ● Inspección asignada          hace 2 min       [Abrir]      │
│   Catedral de Coro · INS-0042                                │
│ ○ Revisión devuelta            hace 1 h         [Abrir]      │
│   “Falta confirmar la severidad de H-02”.                    │
│ ○ Reporte recibido             ayer             [Abrir]      │
│   R-00124 · Catedral de Coro                                 │
├──────────────────────────────────────────────────────────────┤
│ [Cargar más]                                                 │
└──────────────────────────────────────────────────────────────┘
```

Estados de conexión:

| Estado | Texto | Acción |
|---|---|---|
| Conectado | “En vivo” | Ninguna. |
| Reconectando | “Reconectando…” | Backoff automático; no bloquea. |
| Sin conexión | “Sin conexión. Puedes seguir consultando.” | Reintentar y recargar notificaciones. |
| Sesión revocada | “Tu sesión cambió. Inicia sesión de nuevo.” | Redirigir a `/login`. |
| Sin permiso | “No tienes acceso a este recurso.” | Volver a la bandeja. |

### W-10 — Guía Chivito

```text
┌──────────────────────────────────────────────────────────────┐
│ (avatar) Chivito · Guía turístico de FalconSync              │
│          Chivito disponible · corpus 2026.11.20-1             │
├──────────────────────────────────────────────────────────────┤
│ (avatar) Chivito                                             │
│ Tú: ¿Qué puedo visitar cerca de la Catedral?                 │
│                                                              │
│ Chivito: La Catedral de Coro se encuentra en el Casco        │
│          Histórico. Puedes continuar hacia la Plaza Bolívar  │
│          y el Museo…                                         │
│                                                              │
│          Fuentes:                                            │
│          [1] Oficial local · Fundación… · ver cita           │
│          [2] Referencia · …                                  │
│          Etiqueta: Oficial local                             │
│                                                              │
│ Tú: ¿Cuál es el estado de conservación actual?               │
│                                                              │
│ Chivito: No consta una inspección verificada para este       │
│          lugar. Puedo mostrarte la información histórica     │
│          disponible, pero no un diagnóstico.                 │
├──────────────────────────────────────────────────────────────┤
│ [Escribe tu pregunta…]                            [Enviar]   │
│ Las respuestas se basan en fuentes citadas. No son un        │
│ diagnóstico ni una decisión oficial.                         │
└──────────────────────────────────────────────────────────────┘
```

Reglas:

- Chivito es el nombre y el avatar del guía turístico; no es el asistente técnico.
- Cada respuesta muestra citas y etiqueta de confianza.
- Si no hay evidencia suficiente, `abstained=true` y se explica qué falta.
- No se muestra una respuesta sin citas validadas.
- El chat usa HTTP/RAG; no hay WebSocket ni LLM generativo externo en esta iteración.
- El historial tiene altura máxima y barra de desplazamiento propia; el compositor y la franja
  de Telegram permanecen estables aunque aumenten los mensajes.
- La franja de Telegram muestra el icono de la marca en un círculo blanco, el texto «Abrir
  @Falconsync_bot» y un nombre accesible explícito; en móvil el botón ocupa el ancho completo.
- El historial baja al último mensaje al enviar una pregunta, pero no arrastra la vista si la
  persona está leyendo mensajes anteriores. Es enfocable con teclado y tiene nombre accesible.
- El asistente técnico es una pantalla separada, solo para inspector/historiador.

### W-11 — Visor 360°

```text
┌──────────────────────────────────────────────────────────────┐
│ ← Ficha del lugar        Catedral de Coro — Fachada          │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│   [ Imagen fija 2:1 con texto alternativo y descripción ]    │
│                                                              │
│   [ Activar vista 360° ]                                     │
│                                                              │
│   Puntos interactivos                                        │
│   • Plaza Bolívar, escena                                    │
│   • Interior, escena                                         │
│   • Información del lugar                                    │
│                                                              │
├──────────────────────────────────────────────────────────────┤
│ Autoría · Licencia · Fecha                                   │
│ [Centrar] [Ver imagen fija]                                  │
└──────────────────────────────────────────────────────────────┘
```

Estados:

| Estado | Comportamiento |
|---|---|
| Inicial | Se muestra el fallback estático con alt, descripción y créditos; WebGL no se inicializa. |
| Activación | La persona pulsa «Activar vista 360°»; se descarga el derivado y se crea el renderer. |
| Cargando | Texto de carga discreto; la ficha y el fallback siguen disponibles. |
| Error de imagen | Se conserva el fallback y se explica el fallo sin lenguaje técnico. |
| Sin WebGL | Se informa que el navegador no admite la vista interactiva; el fallback permanece. |
| Teclado | Flechas para girar, `+`/`-` para zoom, controles con Tab y Enter. |
| Hotspots | El lienzo los dibuja como ayuda visual; la navegación accesible es una lista de enlaces reales. |
| Movimiento | Sin autogiro, autoplay, pantalla completa ni botón de movimiento. |
| Panorama de inspección | No se sirve por la API turística; 404. |

El detalle técnico está en [`360.md`](./360.md).

### W-12 — Administración de fuentes RAG

```text
┌──────────────────────────────────────────────────────────────┐
│ Administración › Fuentes RAG                  [Registrar fuente]│
│ Filtros: [Estado ▾] [Acceso ▾] [Nivel ▾]                     │
├──────────────────────────────────────────────────────────────┤
│ Título                  Institución   Nivel  Estado    Acción│
│ Informe UNESCO 2008     UNESCO        A      Activa    [Ver] │
│ Plan de gestión local   Municipio     B      Activa    [Ver] │
│ Artículo de prensa     Medio         E      Retirada  [Ver]  │
├──────────────────────────────────────────────────────────────┤
│ Solo usuarios con `source.manage` pueden activar o retirar.  │
└──────────────────────────────────────────────────────────────┘
```

Reglas:

- El registro muestra derechos, licencia, checksum y versión antes de activar.
- Una fuente retirada no se usa en respuestas nuevas; las citas históricas se conservan.
- El historiador consulta; no activa fuentes si `source.manage` sigue siendo solo de admin
  (ver OI-01 en [`CASOS-USO.md`](./CASOS-USO.md)).

### W-13 — Administración de panoramas

```text
┌──────────────────────────────────────────────────────────────┐
│ Administración › Panoramas                    [Subir panorama]│
│ Filtros: [Estado ▾] [Visibilidad ▾] [POI ▾]                  │
├──────────────────────────────────────────────────────────────┤
│ Título              POI              Visibilidad  Estado      │
│ Fachada Catedral    Catedral de Coro Pública      Publicado   │
│ Detalle cubierta    Catedral de Coro Inspección   Aprobado    │
├──────────────────────────────────────────────────────────────┤
│ Derechos: [✓] Autoría  [✓] Licencia  [✓] Consentimiento      │
│ [Previsualizar] [Aprobar] [Publicar] [Archivar]              │
└──────────────────────────────────────────────────────────────┘
```

Reglas:

- No se publica sin autoría, licencia, checksum y fallback.
- `visibility=inspection` nunca aparece en la API turística.
- El formulario no permite escribir una URL pública arbitraria; la imagen se sube y se
  valida.

### W-14 — Cuentas (existente, referencia)

La pantalla `/admin/usuarios` ya implementa tabla, acciones por fila, diálogo accesible,
reautenticación, avisos y errores. El wireframe no se duplica aquí; el contrato vigente está
en [`ADMINISTRACION.md`](./ADMINISTRACION.md) y [`RBAC.md`](./RBAC.md). Las nuevas pantallas
deben reutilizar el mismo patrón de diálogo y confirmación.

### W-15 — Activos patrimoniales

```text
┌──────────────────────────────────────────────────────────────┐
│ Administración › Catálogo patrimonial (solo lectura)         │
│ Filtros: [Estado ▾] [Tipo ▾] [UNESCO ▾] [POI ▾]             │
├──────────────────────────────────────────────────────────────┤
│ Código     Nombre              Tipo       UNESCO    Estado   │
│ FS-CATEDRAL Catedral de Coro   Edificación Inscrito Activo   │
│ FS-CASA-SOL Casa del Sol       Edificación Inscrito Activo   │
├──────────────────────────────────────────────────────────────┤
│ [Ver] [Abrir POI]                                            │
│ El catálogo se carga por seed o importación oficial.         │
└──────────────────────────────────────────────────────────────┘
```

Reglas:

- No hay alta libre de activos: ningún rol puede declarar patrimonio desde la web.
- `unescoStatus` no se deduce del POI; si es `inscribed` o `buffer_zone`, exige `sourceRefs`.
- Un activo `archived` no admite nuevas inspecciones.
- El enlace con un POI es opcional; un POI sin activo sigue siendo turístico.
- El admin consulta el catálogo, pero no inspecciona por su rol.

### W-16 — Celebración de check-in

```text
┌──────────────────────────────────────────────────────────────┐
│                 (check-in atenuado detrás)                   │
│  [altavoz] [Saltar animación]                                 │
│                                                              │
│   [Chivito recortado]        ┌────────────────────────────┐  │
│   brazos levantados          │ Chivito · Guía turístico   │  │
│                              │ ¡Felicidades! ¡Lo lograste!│  │
│                              │ ¡Un lugar más descubierto  │  │
│                              │ en nuestro hermoso Falcón! │  │
│                              └────────────────────────────┘  │
│                                                              │
│   (Chivito sale y vuelve a entrar)                           │
│                              ┌────────────────────────────┐  │
│                              │ ¡Has ganado una insignia!  │  │
│                              │ [parche del POI] Catedral  │  │
│                              │ Religioso                  │  │
│                              │ Lugar visitado: Catedral   │  │
│                              │ [Ver insignias][Seguir]    │  │
│                              └────────────────────────────┘  │
└──────────────────────────────────────────────────────────────┘
```

Reglas:

- Solo se abre con `201` y al menos una insignia nueva.
- La celebración tiene dos fases: felicitación y revelación de la insignia propia del POI.
  Chivito sube desde abajo en 360 ms con un asentamiento de ~1,6 %, mantiene un idle de 3,2 s
  y alterna la pareja de poses entre celebraciones para no repetir siempre la misma reacción.
  Cada aparición reproduce un balido suave (volumen 0,26) y el bocadillo hace un pop de 320 ms
  desde su cola.
- El botón del altavoz silencia o reactiva el sonido, muestra el estado con `aria-pressed` y
  guarda la preferencia en `localStorage`. «Saltar animación», Escape y cerrar detienen el
  audio; con `prefers-reduced-motion` no hay animación ni sonido.
- El nombre, la categoría y el lugar salen de la respuesta del backend; la imagen se resuelve
  por `sourceSlug` en `poi-badge.model.ts`.
- «Saltar animación» lleva al estado final; «Seguir explorando» recibe el foco al terminar.
  Escape y el fondo cierran; al cerrar, el foco vuelve a la confirmación inline.
- No se abre en errores, duplicados, QR inválido o fuera de geocerca.
- `prefers-reduced-motion` muestra el estado final estático, sin entrada, salida, idle ni confeti.

### W-17 — Mesa editorial del historiador

```text
┌──────────────────────────────────────────────────────────────┐
│ Mesa editorial › Contenido histórico       [Nueva propuesta] │
│ [Mis propuestas] [Por revisar]                               │
│ Filtros: [Estado ▾] [Filtrar] [Limpiar]                      │
├──────────────────────────────────────────────────────────────┤
│ Ficha         Autor      Estado       Resumen       Actualiz.│
│ Catedral…     Ana P.     En revisión  Corrige…      06/12/26 │
│ Casa del Sol  Ana P.     Borrador     Añade fuente 05/12/26 │
├──────────────────────────────────────────────────────────────┤
│ [Abrir] / [Revisar]                                          │
└──────────────────────────────────────────────────────────────┘
```

Detalle y revisión:

```text
┌──────────────────────────────────────────────────────────────┐
│ Catedral de Coro                         [En revisión] v2    │
│ Autor: Ana P. · Enviada: 06/12/2026 · Revisor: —             │
├──────────────────────────────────────────────────────────────┤
│ Cambios propuestos: 1 campo con diferencias                  │
│ Historia del lugar                                           │
│ Ficha actual              │ Propuesta                        │
│ (texto publicado)         │ (texto corregido)                │
├──────────────────────────────────────────────────────────────┤
│ [Aprobar y aplicar] [Rechazar]                               │
│ Comentario de revisión (obligatorio al rechazar)             │
└──────────────────────────────────────────────────────────────┘
```

Reglas:

- Solo el historiador accede; `/contenido` y `/contenido/:id` exigen `content.edit` o
  `content.review`. El admin y el inspector reciben `403`.
- El formulario solo edita campos editoriales; coordenadas, categoría, estado, imágenes y
  conservación quedan fuera.
- El autor guarda borradores y los envía a revisión. Una propuesta rechazada se puede editar
  y reenviar; al hacerlo vuelve a `draft`.
- La revisión la hace otro historiador. El autor no ve los botones de aprobar/rechazar sobre
  su propia propuesta.
- El revisor ve el diff entre `baseSnapshot` y `proposed`. La aprobación exige que la ficha no
  haya cambiado; si cambió, se muestra el error `CONTENT_STALE` y no se aplica nada.
- La aprobación deja auditoría y notifica al autor; el envío notifica a los demás
  historiadores. El correo es best-effort.

### W-18 — Reportes histórico-documentales

```text
┌──────────────────────────────────────────────────────────────┐
│ Mesa editorial › Reportes histórico-documentales   [Nuevo]   │
│ [Mis reportes] [Por revisar]                                 │
│ Filtros: [Estado ▾] [Categoría ▾] [Prioridad ▾] [Filtrar]   │
├──────────────────────────────────────────────────────────────┤
│ Reporte                Categoría  Prioridad Estado   Autor    │
│ Fecha por verificar    Fecha      Alta      Abierto  Ana P.   │
│ Fuente faltante…       Fuente     Normal    Aceptado Luis G.  │
└──────────────────────────────────────────────────────────────┘
```

Detalle y revisión:

```text
┌──────────────────────────────────────────────────────────────┐
│ Fecha por verificar                         [Aceptado] v1    │
│ Casa del Sol · Fecha · prioridad Alta                        │
├──────────────────────────────────────────────────────────────┤
│ Autor: Ana P. · Revisor: Luis G. · Creado: 06/12/2026        │
│ Descripción: la fecha publicada no coincide con la fuente…   │
│ Fuentes: Fuente de contraste — https://example.org/fuente    │
│ Propuesta editorial: Abrir propuesta                         │
├──────────────────────────────────────────────────────────────┤
│ [Editar reporte] [Revisar reporte] [Crear propuesta editorial]│
└──────────────────────────────────────────────────────────────┘
```

Reglas:

- Solo el historiador accede; `/contenido/reportes` y `/contenido/reportes/:id` exigen
  `historical.report.create` o `historical.report.review`. Admin e inspector reciben `403`.
- El reporte se crea sobre un POI publicado con categoría (`missing_source`, `date`,
  `attribution`, `rights`, `classification`, `other`), prioridad y hasta 5 fuentes URL. No
  captura GPS ni adjuntos binarios.
- El autor edita un reporte `open` o `rejected`; al editar uno rechazado vuelve a `open`. El
  autor no ve los botones de aceptar/rechazar sobre su propio reporte.
- El revisor acepta o rechaza con comentario; el rechazo exige al menos 10 caracteres. Un
  reporte aceptado muestra “Crear propuesta editorial”, que abre `/contenido/nuevo?reporte=:id`.
- La aprobación de la propuesta vinculada resuelve el reporte (`resolved`) en la misma
  transacción. Un reporte resuelto no se edita: una nueva incidencia crea otro reporte.
- El reporte no comparte cola, estados ni evidencia con conservación.

### W-19 — Edición técnica versionada de activos

```text
┌──────────────────────────────────────────────────────────────┐
│ Administración › Activos patrimoniales       [Volver panel]  │
├──────────────────────────────────────────────────────────────┤
│ Activo              Tipo       UNESCO     Protección  Versión│
│ Catedral de Coro    Monumento  No listado Sin verif.  v0     │
│ Casa del Sol        Edificio   Sin verif. Sin verif.  v0     │
│ …                                                            │
└──────────────────────────────────────────────────────────────┘
```

Detalle y versiones:

```text
┌──────────────────────────────────────────────────────────────┐
│ Editar activo patrimonial                                    │
│ Catedral de Coro · FS-CATEDRAL · versión actual 0            │
├──────────────────────────────────────────────────────────────┤
│ Nombre [....................]  Tipo [Monumento ▾]            │
│ UNESCO [No listado ▾]         Protección [Sin verificar ▾]   │
│ Dirección [.................] Descripción [.................]│
│ Fuentes [https://…]                                          │
│ Geometría: Latitud [..] Longitud [..]                        │
│ Motivo del cambio [.......................................]  │
│ [Guardar nueva versión] [Cancelar]                           │
├──────────────────────────────────────────────────────────────┤
│ Historial: Versión 1 · motivo · campos · actor · snapshot    │
└──────────────────────────────────────────────────────────────┘
```

Reglas:

- Solo admin accede; `/admin/activos` y `/admin/activos/:id/editar` están bajo `adminGuard` y
  la API exige `asset.edit`.
- Campos editables: nombre, tipo, estado UNESCO, protección, dirección, descripción, fuentes y
  geometría. `code`, `locationId`, `status`, `notes` y `createdBy` son inmutables.
- El motivo es obligatorio (≥ 10) y se guarda con la versión, el snapshot y la auditoría.
- Cada guardado crea una `HeritageAssetVersion` y una entrada `asset.updated`; el historial
  muestra los snapshots y no se puede editar.
- Un `Point` se corrige con latitud/longitud. Un `Polygon` se conserva desde el levantamiento
  oficial y no se modifica en esta pantalla.
- Un estado UNESCO inscrito o de zona de amortiguamiento exige al menos una fuente.
- No se crea ni se archiva un activo desde la web; el alta sigue siendo por seed/importación.

## 5. Estados obligatorios por pantalla

| Pantalla | Carga | Vacío | Error | Sin permiso | Sin conexión |
|---|---|---|---|---|---|
| Mapa | Esqueleto del mapa | “No hay lugares con estos filtros” | “No se pudo cargar el mapa” | No aplica | Marcador y tarjetas en caché si existen |
| Ficha | Esqueleto | No aplica | “No se pudo cargar este lugar” | No aplica | Contenido previo si existe |
| Crear reporte | Envío con `aria-busy` | No aplica | Errores por campo + resumen | Redirige a login o aviso de solo lectura | Borrador local; no promete envío |
| Mis reportes | Filas esqueleto | “Aún no tienes reportes” | “No se pudieron cargar tus reportes” | Solo personal autorizado; el turista va a `/acceso-denegado` | Última lista si existe |
| Aportar evidencia | Tarjetas esqueleto | “No hay reportes abiertos para aportar evidencia” | “No se pudieron cargar los reportes abiertos” | Reporte lleno o no elegible | Confirmación de aporte |
| Bandeja inspector | Filas esqueleto | “No hay tareas pendientes” | “No se pudo cargar la bandeja” | “No tienes capacidad de inspección” | Última lista; aviso |
| Detalle inspección | Esqueleto | “Sin hallazgos todavía” | “No se pudo cargar la inspección” | 404 si no está asignada | Solo lectura; aviso |
| Revisión | Esqueleto | No aplica | Errores de regla de cierre | 403 | No permitir cierre sin conexión |
| Evidencia | Esqueleto | No aplica | Integridad/cuarentena | 404 | No cachear |
| Notificaciones | Esqueleto | “No tienes notificaciones” | “No se pudieron cargar” | No aplica | “Sin conexión”; reintentar |
| Chivito | “Chivito está pensando…” | “Haz una pregunta para empezar” | “Chivito no está disponible” | No aplica | “Sin conexión”; no enviar |
| Celebración | No aplica | No aplica | No se abre | No aplica | No se abre |
| 360 | Esqueleto | “Aún no hay visitas 360 publicadas” | Fallback estático | No aplica | Fallback estático |
| Fuentes RAG | Filas esqueleto | “No hay fuentes registradas” | “No se pudo cargar el registro” | “Solo administración” | Última lista si existe |
| Activos | Filas esqueleto | “No hay activos registrados” | “No se pudo cargar el inventario” | “No tienes `asset.read`” | Última lista si existe |
| Mesa editorial | Filas esqueleto | “No tienes propuestas” / “No hay pendientes” | “No se pudieron cargar las propuestas” | “Solo el historiador accede” | Última lista si existe |
| Detalle editorial | Esqueleto | “La propuesta no tiene diferencias” | “No se pudo cargar la propuesta” | 404/403 | Solo lectura; no aprobar sin conexión |
| Reportes documentales | Filas esqueleto | “No tienes reportes” / “No hay pendientes” | “No se pudieron cargar los reportes” | “Solo el historiador accede” | Última lista si existe |
| Detalle documental | Esqueleto | “Sin fuentes de respaldo” | “No se pudo cargar el reporte” | 404/403 | Solo lectura; no revisar sin conexión |
| Activos patrimoniales | Filas esqueleto | “No hay activos activos” | “No se pudieron cargar los activos” | “Solo administración” | Última lista si existe |
| Edición de activo | Esqueleto | “Sin cambios registrados desde el seed” | “No se pudo cargar el activo” | 404/403 | Solo lectura; no guardar sin conexión |

## 6. Formularios y validación

| Formulario | Campos obligatorios | Validación cliente | Validación servidor |
|---|---|---|---|
| Reporte | Categoría, descripción, fecha, destino | Longitud, fecha no futura, destino | Esquema, capacidad, destino existente, idempotencia |
| Triaje | Decisión, motivo | Motivo en rechazo/cierre | Transición, actor ≠ reportante, versión |
| Inspección | Activo, tipo, alcance | Longitud, activo activo | Estado del activo, inspector válido |
| Hallazgo | Categoría, descripción, severidad propuesta | Longitud, severidad | Inspección en curso, límite 50 |
| Revisión | Decisión, notas, resultado | Resultado y severidades | Revisor ≠ inspector, transición |
| Intervención | Inspección, hallazgos, tipo, descripción, ejecutor | Al menos un hallazgo | Pertenencia, estado, separación |
| Propuesta editorial | POI publicado, resumen al enviar | Longitudes, URLs, resumen ≥ 10 | Snapshot, cambios reales, versión, revisor distinto |
| Reporte documental | POI, categoría, prioridad, título, descripción | Longitudes y fuentes URL | POI publicado, hasta 5 fuentes, revisor distinto del autor |
| Activo patrimonial | Nombre, tipo, UNESCO, protección, motivo | Longitudes, coordenadas, motivo ≥ 10 | UNESCO con fuente, versión, campos inmutables |
| Verificación | Notas | Longitud | Verificador ≠ ejecutor, evidencia disponible |
| Fuente RAG | Título, institución, versión, licencia, derechos, checksum | Campos y URL | Checksum, duplicado, derechos |
| Panorama | Título, imagen, autor, licencia, crédito, fallback | Relación 2:1, tamaño | Checksum, derechos, estado |

Mensajes:

- El error de campo se muestra junto al campo y se anuncia con `aria-describedby`.
- El resumen de errores usa `role="alert"` y enlaces al campo.
- Los mensajes no revelan si un recurso ajeno existe.
- Los códigos técnicos se conservan para soporte, pero no se muestran crudos.

## 7. Accesibilidad y responsive

- **WCAG 2.2 AA** como objetivo de aceptación, no como afirmación actual.
- Foco visible en todos los controles; no se elimina `outline` sin reemplazo.
- Orden de tabulación coherente con el orden visual.
- `<dialog>` nativo para confirmaciones; foco atrapado y retorno al disparador.
- No se usa solo color para estado, severidad ni conservación.
- Contraste mínimo 4.5:1 para texto normal y 3:1 para texto grande.
- Zoom al 200 % sin pérdida de contenido ni solapamiento.
- `prefers-reduced-motion`: sin animaciones automáticas en 360, mapas y transiciones.
- Imágenes con `alt` significativo; imágenes decorativas con `alt=""`.
- Videos/audio con subtítulos y transcripción cuando existan.
- Tablas con encabezados y caption; en móvil se transforman en tarjetas, no se ocultan datos.
- Puntos de ruptura propuestos: 360 px, 768 px, 1024 px y 1280 px.
- En campo, objetivos táctiles de al menos 44 × 44 px.

## 8. Contenido y tono

| Situación | Texto propuesto |
|---|---|
| Sin inspección | “Sin inspección verificada” |
| Inspección buena | “Buen estado · Verificado el 13/11/2026” |
| Inspección regular | “Estado regular · Verificado el 13/11/2026” |
| Inspección deficiente | “Estado deficiente · Verificado el 13/11/2026” |
| Reporte recibido | “Recibido. Un inspector lo revisará.” |
| Reporte rechazado | “No se aceptó el reporte. Motivo: …” |
| Inspección vacía | “Registra al menos un hallazgo o declara que no encontraste daños.” |
| Cierre bloqueado | “Falta verificar una intervención antes de cerrar.” |
| Evidencia en cuarentena | “La evidencia no está disponible porque no superó el análisis de seguridad.” |
| Sin conexión | “Sin conexión. Puedes seguir consultando; los cambios se enviarán cuando vuelvas.” |
| Sesión revocada | “Tu sesión cambió. Inicia sesión de nuevo.” |

No se usan mensajes que culpen al usuario ni términos como “error fatal”, “ilegal” o
“denegado” sin explicación. “Denegado” se reserva para `403` con una acción clara.

## 9. Trazabilidad

| Pantalla | Casos de uso | Requisitos |
|---|---|---|
| W-01, W-02 | UC-01, UC-16 | RF-16, RF-67 a RF-70 |
| W-03, W-04 | UC-01, UC-02 | RF-16, RF-17, RF-34 |
| W-05 | UC-03, UC-04, UC-05 | RF-18 a RF-20 |
| W-06 | UC-06, UC-07, UC-12 | RF-21, RF-22, RF-41, RF-42 |
| W-07 | UC-08, UC-11 | RF-23, RF-24, RF-27 |
| W-08 | UC-12 | RF-35 a RF-43 |
| W-09 | UC-13 | RF-44 a RF-52 |
| W-10 | UC-14, UC-15 | RF-59 a RF-66 |
| W-11 | UC-16 | RF-67 a RF-70 |
| W-12 | UC-17 | RF-53 a RF-55 |
| W-13 | UC-16 | RF-67 a RF-70 |
| W-14 | Fase 2 | RF-08 a RF-15 |
| W-15 | UC-19 | RF-11, RF-12 |
| W-16 | Check-in válido | RF-95, RF-96, HU-28 |
| W-17 | UC-20 | RF-15, RF-100 a RF-104, HU-06 |
| W-18 | UC-22 | RF-105 a RF-109, HU-31 |
| W-19 | UC-23 | RF-110 a RF-114, HU-32 |

## 10. Decisiones pendientes

- **D-13:** separación `/admin` y `/inspecciones`; este documento la asume.
- **D-14:** `/admin` solo para administradores; no se amplía a inspectores.
- **D-17:** identidad del reportante visible a inspector/revisor; la UI la muestra solo en
  contexto autorizado.
- **D-18:** audio e idiomas; las pantallas de audio quedan condicionadas.
- **D-23:** retención; no se muestra una fecha de borrado al usuario hasta aprobarla.
- **OI-01:** capacidad del historiador para gestionar fuentes.
- **OI-02/OI-03:** capacidad y endpoint de aprobación de intervenciones.
- **Biblioteca 360°:** se elige tras verificar licencia y accesibilidad; no se declara en este
  documento.
- **Historiador:** la mesa editorial `/contenido` y los reportes histórico-documentales en
  `/contenido/reportes` quedaron implementados. La edición técnica de activos está en
  `/admin/activos`; el rollback y el archivo lógico siguen pendientes.

## 11. Criterios de aceptación

- [ ] Cada ruta propuesta tiene guard, capacidad y estado de error definidos.
- [ ] Cada flujo de [`CASOS-USO.md`](./CASOS-USO.md) tiene al menos una pantalla asociada.
- [ ] Los wireframes cubren carga, vacío, error, sin permiso y sin conexión.
- [ ] La evidencia nunca se representa con una URL pública.
- [ ] La conservación pública solo se muestra con inspección cerrada y revisada.
- [ ] El visor 360 tiene fallback, teclado y movimiento reducido.
- [ ] Las acciones críticas usan diálogo nativo, motivo y confirmación.
- [ ] Los textos no prometen funcionalidad no implementada.
- [ ] La revisión de accesibilidad se hará sobre la implementación, no sobre este documento.
