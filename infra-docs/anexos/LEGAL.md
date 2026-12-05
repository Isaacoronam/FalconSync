# Marco legal, privacidad y consentimiento

> **Anexo técnico.** Documento de detalle subordinado a [`../SEGURIDAD.md`](../SEGURIDAD.md). Se conserva por precisión técnica; si hay contradicción, prevalece el canónico y se corrige este anexo.


Fecha de corte: 2026-11-27.

Este documento describe cómo FalconSync cumple los compromisos legales del prototipo. No
sustituye la revisión de un abogado venezolano. Las afirmaciones sobre la ley se basan en el
marco indicado al final y deben verificarse antes de un despliegue público definitivo.

## 1. Identidad del responsable

| Campo | Valor |
|---|---|
| Proyecto | FalconSync |
| Naturaleza | Prototipo académico sin fines comerciales |
| Integrantes | Isaac Martínez, Ángel Delmoral, Ángel Villanueva y Luis Romero |
| Docente director | Ing. Leonel Antonio Córdova |
| Institución de contexto | UNEFA Falcón - Coro, Ingeniería de Sistemas |
| Asignatura | Electiva técnica vinculada a Inteligencia Artificial (nombre exacto pendiente) |
| Correo de contacto y privacidad | falconsyncgroup@gmail.com |
| Domicilio de referencia | Coro, Estado Falcón, Venezuela |
| RIF | No aplica; el proyecto no realiza actividad comercial |
| Autoridad de consumo | SUNDDE, solo si en el futuro existiera una relación de consumo onerosa |
| Autoridad de datos | Tribunales venezolanos (hábeas data); no existe una superintendencia de datos equivalente a la SIC colombiana |

El aviso legal aclara que la UNEFA no ha adoptado oficialmente el prototipo. Mientras no exista
una autorización escrita, no se usa el logo institucional ni se afirma aval universitario.

## 2. Documentos publicados

Los textos viven en `projects/backend/microservices/legal/legalDocuments.js` y se publican en
MongoDB como versiones inmutables. La versión inicial es `1.0.0`, vigente desde el
2026-11-27.

| Slug | Documento | ¿Requiere aceptación? |
|---|---|---|
| `aviso-legal` | Aviso legal | No |
| `terminos` | Términos y Condiciones | Sí, casilla separada |
| `privacidad` | Política de Privacidad | Sí, casilla separada |
| `cookies` | Política de Cookies | No; solo informativa porque no hay cookies no esenciales |
| `reembolsos` | Política de Reembolsos | No; el servicio es gratuito y no hay pagos |

Reglas:

- Una versión publicada no se edita. Cualquier cambio de texto exige subir la versión
  (`1.0.1`, `1.1.0`, etc.) y volver a pedir consentimiento.
- El servidor calcula un SHA-256 del contenido y lo guarda en el documento y en cada
  aceptación.
- Las casillas nunca vienen premarcadas. Términos y Privacidad se aceptan por separado.
- Si el texto cambia sin subir la versión, `ensureLegalDocuments()` aborta el arranque.

Para publicar o actualizar:

```bash
npm --prefix projects/backend run seed:legal
```

## 3. Flujo de alta y consentimiento

```text
registro
  → cuenta pending_email (sin sesión)
  → correo con enlace de un solo uso (24 h)
  → POST /api/auth/verify-email
  → cuenta pending_consent + ticket de consentimiento (30 min)
  → pantalla con dos casillas separadas
  → POST /api/auth/consent
  → cuenta active + sesión + cookie de refresco
```

Detalles de seguridad:

- El token de verificación y el ticket de consentimiento son aleatorios de 32 bytes; en la
  base solo se guarda su SHA-256.
- Son de un solo uso. Reenviar el correo o volver a iniciar sesión invalida el anterior.
- El registro no crea sesión ni cookie. No se activa ninguna cuenta sin correo verificado.
- El consentimiento se registra después de verificar la propiedad del correo.
- Iniciar sesión con una cuenta `pending_email` responde `EMAIL_NOT_VERIFIED`; con una cuenta
  `pending_consent` responde `CONSENT_REQUIRED` y entrega un ticket nuevo.
- Los usuarios existentes sin `accountStatus` se consideran legados y conservan el acceso.
  Antes de un despliegue público hay que decidir si se migran a re-consentimiento con
  `scripts/backfillEmailVerification.js` (pendiente de implementar).

## 4. Evidencia de consentimiento

| Colección | Contenido | Notas |
|---|---|---|
| `LegalDocument` | Texto completo por versión, hash, vigencia, estado | Inmutable por versión |
| `ConsentRecord` | Usuario, correo, documento, versión, hash, fecha/hora del servidor, método, IP hash, agente de usuario, referencia a evidencia | Solo inserción; no hay endpoints de edición o borrado |
| `ConsentEvidence` | IP completa (opcional), HMAC de IP, agente de usuario, idioma, origen, fecha, retención | La IP completa tiene `select: false` y no se exporta en la constancia |
| `ConsentChallenge` | Hash del token, propósito, expiración, uso, contexto | Un solo uso |
| `ConsentAnchor` | Root de Merkle diario + HMAC encadenado con el ancla anterior | Permite detectar alteraciones |

La aceptación guarda `subjectEmailVerified: true` y `emailVerifiedAt`. La constancia
administrativa incluye el snapshot del documento, el hash, la evidencia de red y la
verificación del ancla. Se genera en:

```text
GET /api/admin/legal/consent-records/:id/certificate
```

La exportación completa se obtiene en:

```text
GET /api/admin/legal/consent-records/export
```

Anclas diarias:

```bash
# Ancla el día anterior (UTC)
npm --prefix projects/backend run legal:anchor

# Ancla un día concreto y verifica un ancla
npm --prefix projects/backend run legal:anchor -- --day 2026-11-26
npm --prefix projects/backend run legal:anchor -- --verify <id>
```

En producción conviene programar el ancla diaria (cron o tarea del proveedor) después de
cerrar el día UTC. El ancla de un día ya cerrado no debe recalcularse.

Retención: los consentimientos y su evidencia de red se conservan hasta 5 años
(`CONSENT_EVIDENCE_RETENTION_DAYS=1825`). Las cuentas no verificadas se eliminan a los 7 días.
La política de privacidad explica ambos plazos. La purga se ejecuta con:

```bash
npm --prefix projects/backend run legal:purge
```

Programa esa tarea a diario o semanalmente y conserva el resultado en los logs de operación.

## 5. Endpoints

| Método | Ruta | Acceso | Resultado |
|---|---|---|---|
| `GET` | `/api/legal/documents` | Público | Documentos publicados con secciones y hash |
| `GET` | `/api/legal/documents/:slug` | Público | Documento vigente |
| `GET` | `/api/legal/status` | Bearer | Estado de consentimientos y pendientes del usuario |
| `POST` | `/api/legal/accept` | Bearer | Re-consentimiento de un usuario activo |
| `POST` | `/api/auth/register` | Público | Crea cuenta `pending_email`; no crea sesión |
| `POST` | `/api/auth/resend-verification` | Público | Reenvía el enlace con respuesta genérica |
| `POST` | `/api/auth/verify-email` | Público | Consume el enlace y devuelve ticket de consentimiento |
| `POST` | `/api/auth/consent` | Público + ticket | Registra la aceptación y crea la sesión |
| `POST` | `/api/auth/delete-account` | Bearer + contraseña | Elimina el contenido personal, anonimiza la cuenta y conserva la evidencia legal |
| `GET` | `/api/admin/legal/consent-records` | Admin | Lista filtrable de aceptaciones |
| `GET` | `/api/admin/legal/consent-records/:id/certificate` | Admin | Constancia con verificación de ancla |
| `GET` | `/api/admin/legal/consent-records/export` | Admin | Exportación JSON |
| `GET` | `/api/admin/legal/anchors` | Admin | Anclas creadas |
| `POST` | `/api/admin/legal/anchors` | Admin | Crea el ancla de un día cerrado |
| `GET` | `/api/admin/legal/anchors/:id/verify` | Admin | Recalcula root y HMAC |

El middleware `authenticate` bloquea escrituras cuando un usuario `active` tiene un perfil
legal desactualizado (`LEGAL_RECONSENT_REQUIRED`). Las lecturas y los endpoints
`/api/legal/*` y `/api/auth/*` siguen disponibles para completar el re-consentimiento, cerrar
sesión o eliminar la cuenta.

## 6. Cookies y almacenamiento local

- Única cookie: `falconsync_refresh`, propia, técnica, HttpOnly, SameSite=Strict,
  `Path=/api/auth`, 7 días, `Secure` en producción.
- `localStorage`: solo la preferencia de sonido de la interfaz.
- Terceros: teselas de OpenStreetMap. No se instalan cookies de analítica, publicidad ni
  píxeles.
- No hay banner porque no existen cookies no esenciales. Si se añade analítica o publicidad,
  hará falta consentimiento previo y una nueva versión de la política.

## 7. Minimización de datos

Datos solicitados al usuario: nombre, apellido, correo y contraseña. Opcionales: biografía y
avatar. No se piden RIF, cédula, pasaporte, teléfono, domicilio, fecha de nacimiento, datos
bancarios, salud ni creencias.

Medidas implementadas:

- Check-in: la geocerca se valida con la posición recibida, pero se guarda redondeada a 3
  decimales (~110 m), junto con la distancia entera y el radio. No se conserva la posición
  exacta del dispositivo.
- Imágenes de avatar, POI y check-in: `sharp` re-codifica y elimina EXIF/GPS antes de guardar.
- La evidencia de conservación mantiene su propio flujo privado y auditado.
- No hay analítica de terceros ni venta de datos.
- La evidencia de consentimiento separa el hash de IP de la IP completa.

La eliminación autoservicio está implementada en `POST /api/auth/delete-account`. Exige la
contraseña actual y la palabra `ELIMINAR`, borra el perfil, avatar, fotos de check-in, visitas,
insignias, conversaciones, vinculación de Telegram, tokens y sesiones, y convierte la cuenta en
un tombstone sin datos identificatorios. El correo original queda libre para un nuevo registro.
`ConsentRecord` y `ConsentEvidence` se conservan hasta 5 años porque son la prueba de la
aceptación. Los roles administrativos o institucionales no pueden autodestruirse: deben ser
gestionados por un administrador. La operación se audita como `account.deleted`.

La exportación autoservicio de datos sigue pendiente; se atiende por
`falconsyncgroup@gmail.com`.

## 8. Marco jurídico venezolano

| Norma | Uso en el proyecto |
|---|---|
| Constitución de la República Bolivariana de Venezuela, arts. 28 y 60 | Hábeas data, privacidad, intimidad, imagen y protección de datos |
| Decreto-Ley N.º 1.204 sobre Mensajes de Datos y Firmas Electrónicas (2001), arts. 4, 7 y 8 | Consentimiento, información y finalidad del tratamiento |
| Ley Especial contra los Delitos Informáticos (2001), arts. 20 a 22 | Acceso y divulgación indebida de datos; medidas de seguridad |
| Ley sobre el Derecho de Autor (1993) | Obras, fotografías, personaje y contratos de cesión |
| Ley Orgánica de Protección al Consumidor y al Usuario y SUNDDE | Solo relevante si en el futuro hay pagos; hoy no hay relación onerosa |
| Ley Orgánica para la Protección de Niños, Niñas y Adolescentes | El servicio se limita a mayores de 18 años |

No se cita la SIC: es la autoridad colombiana y no aplica en Venezuela. Tampoco se afirma que
exista una autoridad administrativa venezolana especializada en protección de datos.

## 9. Configuración de correo

Para desarrollo y demo existe un buzón local. El registro escribe el mensaje en
`logs/mail-outbox.jsonl` y la consola indica la ruta; el token no se imprime en la consola.
El archivo debe tratarse como información sensible y no versionarse.

El correo de verificación usa una plantilla de marca con el emblema y el panorama de Médanos
incrustados, una sola acción, enlace de respaldo, versión texto plano y enlaces a Términos,
Privacidad y Cookies. No incluye píxeles de seguimiento ni imágenes remotas. El sistema visual
está en [`DISENO-UX.md`](./DISENO-UX.md).

Para abrir el último enlace en Windows:

```powershell
(Get-Content projects/backend/logs/mail-outbox.jsonl -Tail 1 | ConvertFrom-Json).text
```

Para enviar correo real:

```dotenv
PUBLIC_WEB_URL=https://tu-dominio.example
MAIL_TRANSPORT=smtp
MAIL_FROM="FalconSync <no-reply@tu-dominio.example>"
MAIL_REPLY_TO=privacidad@tu-dominio.example
SMTP_HOST=smtp.tu-proveedor.example
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=...
SMTP_PASS=...
```

En producción `MAIL_TRANSPORT` debe ser `smtp`; el arranque falla si queda en `outbox`.
También falla si `PUBLIC_WEB_URL` no es una URL http(s) o si en producción apunta a
`localhost`. Al arrancar, la API muestra el transporte activo y la URL pública para detectar
a tiempo una configuración de demo. Configura SPF, DKIM y DMARC. No uses una cuenta personal
como remitente permanente ni guardes credenciales en el repositorio.

## 10. Verificación

```bash
npm --prefix projects/backend test -- test/auth.test.js
npm --prefix projects/backend test -- test/legal.test.js
npm --prefix projects/frontend test -- --watch=false
npm --prefix projects/frontend run e2e -- e2e/auth.spec.ts e2e/registro.spec.ts
```

Criterios de aceptación cubiertos:

- Ninguna cuenta se activa sin correo verificado.
- Términos y Privacidad se aceptan por separado y nunca premarcados.
- Cada aceptación guarda versión, hash, fecha del servidor, correo verificado y evidencia.
- Los tokens son de un solo uso y no se guardan en claro.
- Una versión nueva bloquea escrituras hasta el re-consentimiento.
- El ancla diaria detecta alteraciones de los registros.
- No se piden datos fiscales ni identificadores innecesarios.

## 11. Pendientes antes de publicar

1. Revisión por un abogado venezolano de los cuatro textos y del flujo de evidencia.
2. Confirmación escrita de la UNEFA sobre uso del nombre institucional, políticas de datos y
   titularidad del proyecto.
3. Nombre exacto de la asignatura electiva.
4. Exportación autoservicio de cuenta o un procedimiento interno documentado con plazos.
5. Cambio de correo con verificación del nuevo y notificación al anterior.
6. Purga programada de evidencia vencida y de cuentas `pending_email`.
7. Sustitución o retiro de las imágenes sin derechos verificados (ver `ASSETS-RIGHTS.md`).
8. Rediseño y registro de Chivito (ver `CHIVITO-BRAND.md`).
9. Revisar si la Ley de Infogobierno o normas internas de la UNEFA aplican al prototipo.
10. Decidir si los usuarios legados deben re-consentir y ejecutar la migración.
