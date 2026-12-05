# Diseño de experiencia, interfaz y correo — FalconSync

> **Anexo técnico.** Documento de detalle subordinado a [`../PRODUCTO.md`](../PRODUCTO.md). Se conserva por precisión técnica; si hay contradicción, prevalece el canónico y se corrige este anexo.


| Campo | Valor |
|---|---|
| Versión | 1.1 |
| Fecha | 2026-11-27 |
| Estado | Vigente para la SPA y los correos transaccionales |
| Relacionados | [`IDENTIDAD.md`](./IDENTIDAD.md), [`AUTENTICACION.md`](./AUTENTICACION.md), [`LEGAL.md`](./LEGAL.md) |

Este documento es la fuente de verdad para las decisiones de experiencia, interfaz y
comunicación de FalconSync. Los quince principios son heurísticas de diseño de producto; no
se atribuyen a una unidad académica. La identidad visual concreta vive en
[`IDENTIDAD.md`](./IDENTIDAD.md).

## 1. Principios obligatorios

| Principio | Qué exige | Aplicación en FalconSync |
|---|---|---|
| **Ley de Tesler** | El sistema absorbe la complejidad; la persona solo toma la decisión importante. | Una acción principal por pantalla o correo. La verificación, el consentimiento y la eliminación resuelven el resto. |
| **Carga cognitiva** | Menos memoria, menos decisiones y menos ruido. | Una idea por bloque, frases cortas, una columna y máximo tres párrafos antes del CTA. |
| **Ley de proximidad** | Lo relacionado se agrupa; lo distinto se separa. | Marca y titular juntos; CTA y expiración juntos; legal y contacto en el pie. |
| **Regla del pico y el final** | Se recuerda el momento culminante y el cierre. | El pico es el CTA o la confirmación; el final es ayuda, tranquilidad y marca. |
| **Principio de Pareto** | El 20 % de los elementos produce el 80 % del valor. | Logo, titular y CTA concentran el peso visual; el resto es soporte discreto. |
| **Ley de similitud** | Elementos equivalentes se ven y se comportan igual. | Un solo estilo de botón, un solo estilo de enlace y los mismos tokens de color. |
| **Divulgación progresiva** | La complejidad aparece cuando hace falta. | El correo pide verificar; el consentimiento muestra las casillas después; el detalle legal vive en su documento. |
| **Efecto de estética y usabilidad** | La belleza aumenta la confianza y la claridad percibida. | Paleta cálida, emblema ilustrado, panorama de Médanos, titular serif y espacio en blanco; sin decoración que compita con la acción. |
| **Efecto de posición serial** | Importan el primer y el último elemento. | La marca y el propósito abren; la ayuda y el contacto cierran. El CTA no se entierra. |
| **Reconocer en vez de recordar** | La interfaz debe ser familiar y reconocible. | Logo, paleta y patrón de verificación conocidos; sin códigos que memorizar. |
| **Ley de Parkinson** | La tarea se expande hasta llenar el tiempo disponible. | Copy de baja fricción: “solo falta confirmar”, un clic, sin listas largas. |
| **Ley de región común** | Lo que comparte una región se percibe como una unidad. | Tarjeta, secciones con separadores y callout propio para el enlace de respaldo. |
| **Efecto por defecto** | El camino seguro debe ser el más fácil. | Una acción principal; el consentimiento exige dos casillas sin premarcar y un único botón de activación. |
| **Paradoja del usuario activo** | La persona quiere control sin carga. | Un CTA, un enlace de respaldo y un canal de ayuda; no cinco formas de hacer lo mismo. |
| **Conexión uniforme** | Alineación, líneas y fondos conectan lo relacionado. | Una columna, eje vertical continuo, panorama fundido a crema, reglas dorada y arena, y un mismo ancho interior. |

## 2. Contexto de producto

- **Producto:** FalconSync, SPA Angular 21 + API Express 5 + MongoDB.
- **Lugar:** Santa Ana de Coro, Falcón, Venezuela.
- **Naturaleza:** demostración académica. No es un servicio oficial de turismo, patrimonio ni
  de la UNEFA.
- **Público:** turistas, estudiantes, ciudadanos y personal de conservación; mayores de 18
  años.
- **Tono:** cálido, directo, patrimonial y sin burocracia. Se explica lo necesario y se evita
  el lenguaje técnico innecesario.
- **Identidad:** emblema circular con Chivito, dunas y sol; tokens `--ink`, `--paper`, `--cream`,
  `--sand`, `--terracotta`, `--gold`; Segoe UI en la SPA. En correo, Georgia para titulares y
  la pila del sistema para el cuerpo.

### Restricciones

- No afirmar aval, certificación o titularidad de la UNEFA.
- No usar ® ni afirmar que Chivito está registrado.
- No inventar datos, fuentes, horarios, precios ni fotografías.
- No pedir RIF, cédula, teléfono, domicilio, fecha de nacimiento ni datos bancarios.
- No usar patrones oscuros: casillas premarcadas, urgencia falsa, culpa o letra pequeña
  engañosa.
- No incluir píxeles de seguimiento ni cookies no esenciales.
- No usar más de una acción principal por pantalla o correo.

## 3. Viaje de cuenta

```text
Registro → Correo de verificación → Confirmación → Consentimiento → Mapa
             confianza              pico           control         recompensa
```

- **Correo:** genera confianza y conduce a una sola acción.
- **Confirmación:** valida el esfuerzo y explica el siguiente paso.
- **Consentimiento:** dos casillas separadas, sin premarcar, con un único botón.
- **Mapa:** recompensa inmediata; no se interpone otro formulario.

## 4. Sistema de correo transaccional

### 4.1 Estructura

1. Panorama de Médanos de Coro a todo el ancho (1400 px), con un degradado final a
   `#f6ecdc`; la tarjeta se superpone 110 px (56 px en móvil).
2. Tarjeta de 600 px con barra terracota de 6 px en su borde superior.
3. Logo emblemático de 112 px (96 px en móvil), que se apoya entre el panorama y la tarjeta,
   con `alt="FalconSync"`.
4. Regla dorada de 40 × 2 px.
5. Eyebrow `CUENTA FALCONSYNC` en dorado oscuro.
6. Titular serif de 30 px (26 px en móvil).
7. Introducción breve y personalizada.
8. CTA principal.
9. Microcopy de expiración.
10. Callout con el enlace de respaldo.
11. Frase de siguiente paso.
12. Cierre humano: “Gracias por ser parte de FalconSync.”
13. Separador y pie con ayuda, legal, contacto y carácter académico.

### 4.2 Tokens

| Uso | Valor |
|---|---|
| Fondo exterior | `#f6ecdc` |
| Tarjeta | `#fffdf8` |
| Borde y separadores | `#ead9bf` |
| Texto principal | `#2b1a13` |
| Texto secundario | `#5d4338` |
| Texto atenuado | `#6f5b50` |
| CTA | `#b4532a` |
| Enlaces | `#7d3420` |
| Eyebrow | `#96630f` |
| Acento | `#d99a2b` |

El panorama se funde hacia `#f6ecdc` en el 14 % inferior para que la imagen termine en la misma
base crema de la página, sin un corte visible entre el fondo y la tarjeta.

### 4.3 Reglas técnicas

- Ancho máximo de 600 px; contenido interior de 480 px.
- Tablas con `role="presentation"` y CSS inline.
- Dos imágenes, ambas incrustadas por CID: el panorama de Médanos y el emblema de FalconSync.
  Sin imágenes externas.
- El panorama se inserta como `<img>` a todo el ancho, no como `background-image`, para que
  Gmail lo muestre igual que el logo y no dependa de CSS ni de una URL pública.
- En Outlook de escritorio se fija el panorama a 600 × 304 px con CSS condicional para evitar
  que el motor de Word lo deforme.
- Sin JavaScript, formularios, fuentes externas ni píxeles de seguimiento.
- Versión texto plano con el enlace completo.
- `lang="es"`, `dir="ltr"`, `alt` descriptivo y jerarquía `h1` + párrafos.
- Media query para móvil y modo oscuro progresivo.
- El enlace de respaldo se muestra como texto copiable.
- Presupuesto de peso: los adjuntos binarios suman menos de 70 KB para que el mensaje en
  base64 no alcance el recorte de 102 KB de Gmail.

### 4.4 Contenido del correo de verificación

- **Asunto:** `Confirma tu correo · FalconSync`.
- **Preheader:** activa tu cuenta y explica la vigencia del enlace.
- **Fondo:** panorama de Médanos de Coro con el emblema apoyado sobre la tarjeta.
- **Titular:** `Verifica tu correo`.
- **Cuerpo:** saludo, propósito y una sola instrucción.
- **CTA:** `Verificar mi correo`.
- **Microcopy:** vence en 24 horas y es de un solo uso.
- **Respaldo:** “¿No funciona el botón? Copia este enlace”.
- **Siguiente paso:** Términos y Privacidad en dos casillas separadas.
- **Cierre:** agradecimiento.
- **Pie:** “Si no creaste esta cuenta…”, ayuda, Términos, Privacidad, Cookies,
  “FalconSync · Demostración académica”, Coro, Falcón, Venezuela y contacto.

### 4.5 Accesibilidad y compatibilidad

- Contraste AA; cuerpo de 16 px y texto auxiliar de 12–13 px.
- Enlace con texto descriptivo, nunca “haz clic aquí”.
- El correo sigue siendo comprensible si las imágenes se bloquean.
- Probar en Gmail web y móvil; después Outlook de escritorio y modo oscuro.
- No usar fondos, sombras ni gradientes como única fuente de información.

## 5. Reglas de operación para `unidad-02-diseno`

1. Leer este documento y [`IDENTIDAD.md`](./IDENTIDAD.md) antes de proponer una interfaz o un
   correo.
2. Explicar qué principios refuerza cada decisión relevante; no basta con enumerarlos.
3. Priorizar una acción principal y una jerarquía clara.
4. Justificar cualquier excepción a la paleta, tipografía o estructura.
5. No introducir patrones oscuros, datos inventados ni afirmaciones institucionales.
6. Entregar criterios de aceptación verificables, no solo una descripción estética.
7. Para correos, incluir asunto, preheader, HTML, texto plano, enlaces y versión móvil.
8. Revisar el resultado con la vista previa local y, cuando sea posible, en Gmail real.

## 6. Checklist de aceptación

- [ ] Se entiende qué hacer en menos de 5 segundos.
- [ ] Hay una sola acción principal.
- [ ] La marca se reconoce sin explicación.
- [ ] El CTA y el enlace de respaldo funcionan.
- [ ] El contenido sigue siendo legible sin imágenes.
- [ ] La versión móvil no desborda ni exige zoom.
- [ ] El pie incluye contacto, legal y carácter académico.
- [ ] No hay afirmaciones institucionales, datos inventados ni patrones oscuros.
- [ ] Cada decisión puede justificarse con al menos uno de los quince principios.
- [ ] Se ejecutaron las pruebas y la vista previa.

## 7. Mantenimiento

- Si cambia la identidad visual, actualizar primero [`IDENTIDAD.md`](./IDENTIDAD.md) y luego
  este documento.
- Si cambia el emblema, sustituir `projects/backend/assets/brand/falconsync-logo-source.png`
  por el PNG limpio y regenerar el logo y el panorama con
  `npm --prefix projects/backend run mail:assets`.
- La vista previa se genera con `npm --prefix projects/backend run mail:preview` y se abre
  desde `projects/backend/logs/email-preview.html`.
- Cualquier cambio de copy debe conservar la versión texto plano y los enlaces legales.

## 8. Validación

- Backend: 205/205 pruebas, incluidas las de la plantilla de correo.
- Frontend: 121/121 pruebas; build de producción correcto.
- E2E: 47 aprobadas + 6 omitidas.
- Vista previa revisada en escritorio y móvil.
- Correo de prueba v2 enviado por SMTP a `falconsyncgroup@gmail.com` con el emblema nuevo y el
  panorama de Médanos, ambos por CID.

