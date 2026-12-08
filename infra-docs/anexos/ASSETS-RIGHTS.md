# Derechos de imágenes, marcas y contenidos

> **Anexo técnico.** Documento de detalle subordinado a [`../SEGURIDAD.md`](../SEGURIDAD.md). Se conserva por precisión técnica; si hay contradicción, prevalece el canónico y se corrige este anexo.


Fecha de corte: 2026-11-27.

Regla del proyecto: **ninguna imagen se publica sin autor, licencia, enlace a la licencia y
origen verificables**, salvo que sea una obra propia con cesión documentada. La naturaleza
académica no elimina el derecho de autor.

## 1. Inventario actual

Fuente: `projects/frontend/src/assets/images/locations/manifest.json`.

| Estado | Cantidad | Significado |
|---|---:|---|
| `credited` | 28 | Autor, licencia y origen declarados |
| `pending-verification` | 18 | Suministradas por el equipo, sin autoría ni licencia confirmadas |
| Total | 46 | Inventario de fotografías de POI |

Las 25 acreditadas originales provienen de Wikimedia Commons con licencias CC BY-SA 3.0 o 4.0.
El 2026-11-30 se añadieron tres imágenes del responsable del proyecto (`plaza-bicentenario.png`,
`piedra-de-san-martin.png` y `virgen-de-santa-ana-de-coro.png`), con autoría y autorización
declaradas. La ficha del lugar muestra el crédito y el enlace a la licencia.

### 1.1 Escenas 360 publicadas

El 2026-11-30 se publicaron 23 escenas equirectangulares de 2048×1024 con autoría
«Responsable del proyecto FalconSync» y la declaración «Uso autorizado por el autor». El
responsable confirmó que las fotografías son propias. La escena de Plaza Bicentenario conserva
personas visibles, incluidas personas menores de edad; se publicó tal como la entregó el
responsable y requiere revisión antes de una difusión externa. Las demás escenas con personas
deben revisarse con el mismo criterio.

## 2. Imágenes que no se publican

El seeder `projects/backend/seeders/seedLocations.js` excluye estos 18 archivos. Si un POI no
tiene una alternativa acreditada, se queda sin fotografía hasta que se resuelva el derecho.

| Archivo pendiente | POI | ¿Hay alternativa acreditada? |
|---|---|---|
| `catedral-de-coro.jpg` | Catedral de Coro | Sí (`-02`, `-03`) |
| `casa-de-las-ventanas-de-hierro.jpg` | Casa de las Ventanas de Hierro | Sí (`-02`, `-03`) |
| `casa-del-sol.jpg` | Casa del Sol | Sí (`-02`, `-03`) |
| `medanos-de-coro.jpg` | Médanos de Coro | Sí (`-02`, `-03`) |
| `parque-nacional-medanos-de-coro.jpg` | Parque Nacional Médanos de Coro | Sí (`-02`, `-03`) |
| `plaza-bolivar-de-coro.jpg` | Plaza Bolívar de Coro | Sí (`-02`, `-03`) |
| `Casa-Museo-Locos-de-la-Vela.jpg` | Casa Museo Locos de la Vela | Sí (`-02`, `-03`) |
| `arco-de-la-federacion.jpg` | Arco de la Federación | No |
| `Gelateria-el-sol.jpeg` | Gelatería El Sol | No |
| `ciudad-deportiva-coro.jpg` | Ciudad Deportiva | No |
| `mirador-ali-primera.jpg` | Mirador Alí Primera | No |
| `monumento-de-las-madres-coro.jpg` | Monumento de las Madres | No |
| `museo-alberto-herique-coro.jpg` | Museo Alberto Henríquez | No |
| `museo-diocesano-de-coro.jpg` | Museo Diocesano | No |
| `museo-guadalupano.jpg` | Museo Guadalupano | No |
| `paseo-independencia-coro.jpg` | Paseo Independencia | No |
| `plaza-antillana-coro.jpg` | Plaza Antillana | No |
| `teatro-armonia.jpg` | Teatro Armonía | No |

Para aplicar el cambio en una base existente:

```bash
npm --prefix projects/backend run seed:sync
npm --prefix projects/backend run audit:images
```

`seed:sync` actualiza `images` e `imageCredits` de los POI y retira las pendientes.
`audit:images` falla si una imagen pendiente reaparece en un POI o aventura publicada.

> **Estado local 2026-11-30:** la base 27018 todavía conserva 18 fotografías de popup
> marcadas `pending-verification` en `locations.images`. `audit:images` las reporta y no debe
> confundirse con las 23 escenas 360, que sí tienen autoría declarada. Antes de un despliegue
> externo hay que ejecutar `seed:sync` o reemplazar esas 18 imágenes por alternativas acreditadas.

También se cambiaron la portada y la insignia de la Ruta del Casco Histórico, que apuntaban a
`catedral-de-coro.jpg` y `arco-de-la-federacion.jpg`; ahora usan fotografías acreditadas de la
Catedral.

## 3. Cómo incorporar una imagen nueva

1. Descargar el archivo original, no una miniatura de buscador.
2. Verificar en la página de origen: autor, licencia, versión y si permite uso comercial y
   modificaciones.
3. Guardar una copia de la página o del recibo de licencia en el expediente interno.
4. Anotar en el manifiesto: archivo, POI, autor, licencia, URL de licencia y URL de origen.
5. Añadir el crédito en `imageCredits` del seeder.
6. Ejecutar `audit:images` antes de publicar.
7. Si la imagen muestra personas identificables, obtener consentimiento o difuminar rostros.
   No se publican imágenes de menores.
8. Si la imagen es de un museo o interior privado, confirmar que el reglamento del recinto
   permite fotografía y publicación.

## 4. Fotografías de personas

- No se suben retratos de terceros sin consentimiento verificable.
- Las fotos de check-in son privadas por defecto y solo las ve su dueño.
- La moderación puede retirar una imagen por privacidad, derechos de autor o imagen de
  menores.
- Para material promocional con personas se necesita una autorización escrita que indique
  finalidad, plazo, territorio y posibilidad de retirar el consentimiento.

## 5. Marca, logotipo y mascota

| Activo | Estado | Acción |
|---|---|---|
| Nombre `FalconSync` | Uso como signo del proyecto | Buscar antecedentes y registrar marca mixta |
| Logotipo del chivo, sol y médanos | Diseño propio del equipo | Documentar autoría y archivo fuente; incluir en la solicitud de marca |
| Chivito | Concepto generado con DALL·E y pendiente de finalización humana | Rediseñar, documentar y registrar (ver `CHIVITO-BRAND.md`) |
| Insignias de POI | Ilustraciones del proyecto | Documentar autor y cesión si las hizo un tercero |
| Fondos y texturas | Recursos del proyecto | Verificar origen y licencia |
| Audio de la guía | Procedencia no documentada | No publicar hasta confirmar licencia o reemplazar por audio propio |

No se usa el logo de OpenAI, Cheetos, Wikimedia ni ningún otro tercero como si patrocinara a
FalconSync.

## 6. Contenido textual y fuentes

- Los textos propios se citan con `contentSources` cuando corresponden.
- Las fuentes de RAG declaran derechos y verificador en `corpus/manifests/`.
- No se copian párrafos extensos de terceros sin licencia compatible.
- Las citas breves se atribuyen y se enlazan.
- El contenido patrimonial pendiente de revisión se marca como tal; no se inventan datos.

## 7. Qué hacer si llega un reclamo

1. Registrar fecha, reclamante, obra y enlace.
2. Retirar o suspender el contenido mientras se revisa.
3. Conservar la evidencia de la licencia o del permiso.
4. Responder por `falconsyncgroup@gmail.com` con una decisión motivada.
5. Si no hay acuerdo, seguir el procedimiento legal ante los tribunales competentes.

## 8. Pendientes

- Sustituir las 11 imágenes sin alternativa acreditada por fotografías de Commons con
  licencia compatible, o dejarlas definitivamente sin imagen.
- Confirmar la procedencia y licencia del audio de la guía.
- Documentar la autoría de logotipo, insignias y fondos.
- Completar el expediente de Chivito y su registro.
- Añadir al CI `npm --prefix projects/backend run audit:images` después de sembrar una base de
  prueba.
