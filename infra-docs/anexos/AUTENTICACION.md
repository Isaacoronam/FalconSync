# Autenticación y autorización — Cortes 1, 2 y 5

> **Anexo técnico.** Documento de detalle subordinado a [`../PRODUCTO.md`](../PRODUCTO.md). Se conserva por precisión técnica; si hay contradicción, prevalece el canónico y se corrige este anexo.


Fecha de verificación: 2026-11-28.

## Modelo de sesión

| Elemento | Decisión implementada |
|---|---|
| Access token | JWT de 15 minutos, guardado solo en memoria del frontend. Nunca en `localStorage`. |
| Refresh token | JWT de 7 días en cookie `httpOnly`, `SameSite=Strict`, `Secure` en producción y `Path=/api/auth`. |
| Rotación | Cada refresh revoca la sesión anterior y emite un token nuevo con un `jti` distinto. |
| Persistencia de sesión | Colección `RefreshSession` con hash SHA-256 del refresh token, expiración y estado de revocación. |
| Revocación global | `User.tokenVersion` se incrementa al cambiar la contraseña; el backend lo compara en cada petición autenticada. |
| Hash de contraseña | `bcryptjs` con coste 12 en desarrollo/producción y 10 en pruebas. |
| Roles | `user`, `historian`, `inspector` y `admin`. |
| Bootstrap admin | `scripts/createAdmin.js` con variables `ADMIN_*`; idempotente y sin credenciales por defecto. |
| Cambio obligatorio | El admin creado por bootstrap recibe `mustChangePassword=true`; el backend bloquea rutas de rol hasta el cambio. |
| Nombre de usuario | `User.username` único, generado al registrar o crear el admin. Se edita desde el perfil privado y no se expone como ruta pública. |

La cookie limita su envío a `/api/auth`, no a toda la API. El frontend la usa solo en
`refresh` y `logout`; el resto de peticiones usan el access token en memoria.

`SameSite=Strict` y la comprobación de `Origin` protegen los endpoints con cookie. No se
implementó un token CSRF independiente; si el despliegue separa frontend y API en sitios
distintos, la cookie dejará de enviarse y habrá que revisar el diseño.

## Endpoints

| Método | Ruta | Acceso | Resultado |
|---|---|---|---|
| `POST` | `/api/auth/register` | Público, rate limit | Crea usuario `pending_email`, envía verificación y **no** crea sesión. |
| `POST` | `/api/auth/resend-verification` | Público, rate limit | Reenvía el enlace con respuesta genérica. |
| `POST` | `/api/auth/verify-email` | Público, token de un uso | Marca el correo verificado y devuelve un ticket de consentimiento. |
| `POST` | `/api/auth/consent` | Público, ticket de un uso | Registra Términos y Privacidad y crea la sesión. |
| `POST` | `/api/auth/login` | Público, rate limit | Devuelve access token, usuario y cookie; bloquea cuentas pendientes. |
| `GET` | `/api/legal/documents` | Público | Documentos legales vigentes. |
| `GET` | `/api/legal/status` | Bearer | Consentimientos aceptados y pendientes. |
| `POST` | `/api/legal/accept` | Bearer | Re-consentimiento tras cambiar la versión legal. |
| `GET` | `/api/admin/legal/consent-records` | Bearer + rol `admin` | Registros de consentimiento paginados. |
| `GET` | `/api/admin/legal/consent-records/:id/certificate` | Bearer + rol `admin` | Constancia y verificación de ancla. |
| `GET` | `/api/admin/legal/consent-records/export` | Bearer + rol `admin` | Exportación JSON. |
| `POST` | `/api/admin/legal/anchors` | Bearer + rol `admin` | Ancla diaria de consentimientos. |
| `POST` | `/api/auth/refresh` | Cookie + origen confiable | Rota la sesión y devuelve un access token nuevo. |
| `POST` | `/api/auth/logout` | Cookie | Revoca la sesión y borra la cookie. |
| `GET` | `/api/auth/me` | Bearer | Devuelve el usuario autenticado. |
| `POST` | `/api/auth/change-password` | Bearer | Cambia la contraseña, incrementa `tokenVersion` y revoca las demás sesiones. |
| `POST` | `/api/auth/delete-account` | Bearer + contraseña | Elimina el contenido personal, anonimiza la cuenta, revoca sesiones y audita; conserva la evidencia de consentimiento. |
| `GET` | `/api/profile/me` | Bearer | Perfil privado, estadísticas y últimos check-in. |
| `PATCH` | `/api/profile/me` | Bearer | Edita nombre, apellido, `username` y biografía. |
| `GET` | `/api/profile/avatar` | Bearer | Sirve el avatar del usuario autenticado. |
| `POST` | `/api/profile/avatar` | Bearer + rate limit | Sube o reemplaza el avatar (`multipart/form-data`, campo `image`). |
| `DELETE` | `/api/profile/avatar` | Bearer | Elimina el avatar. |
| `GET` | `/api/profile/check-ins/:checkInId/photo` | Bearer | Sirve la foto de un check-in propio. |
| `GET` | `/api/admin/summary` | Bearer + rol `admin` | Métricas del panel y actividad reciente. |
| `GET` | `/api/admin/users` | Bearer + rol `admin` | Usuarios paginados y filtrables; sin datos sensibles. |
| `PATCH` | `/api/admin/users/:id/role` | Bearer + rol `admin` + reautenticación | Cambia el rol, revoca sesiones y audita. |
| `PATCH` | `/api/admin/users/:id/status` | Bearer + rol `admin` + reautenticación | Activa o desactiva la cuenta, revoca sesiones y audita. |
| `POST` | `/api/admin/users/:id/revoke-sessions` | Bearer + rol `admin` + reautenticación | Revoca sesiones e incrementa `tokenVersion`. |
| `*` | `/api/admin/locations/*` | Bearer + rol `admin` | CRUD de POI, imágenes, archivo y restauración. |
| `GET` | `/api/admin/audit` | Bearer + rol `admin` | Historial de acciones administrativas. |

Errores relevantes: `INVALID_CREDENTIALS`, `EMAIL_IN_USE`, `EMAIL_NOT_VERIFIED`,
`CONSENT_REQUIRED`, `INVALID_OR_EXPIRED_TOKEN`, `LEGAL_DOCUMENTS_CHANGED`,
`LEGAL_RECONSENT_REQUIRED`, `AUTHENTICATION_REQUIRED`, `INVALID_ACCESS_TOKEN`,
`SESSION_REVOKED`, `PASSWORD_CHANGE_REQUIRED`, `FORBIDDEN`, `RATE_LIMITED`,
`LOGIN_THROTTLED`.

### Registro con nombre y apellido

`POST /api/auth/register` recibe `name`, `surname`, `email` y `password`:

- `name` y `surname` son obligatorios, se normalizan con NFC, se recortan y se colapsan
  espacios internos.
- Cada uno admite entre 2 y 16 caracteres y solo letras Unicode, espacios internos,
  guiones y apóstrofes. Se rechazan números, emojis y otros símbolos.
- Se aceptan formas como `María José`, `Pérez-Jiménez` y `O'Brien`.
- El `username` generado parte de `name + surname` y conserva el mecanismo de sufijos
  para evitar colisiones.
- Las cuentas creadas antes de esta regla conservan `surname` vacío; la interfaz muestra
  el nombre disponible y permite completar el apellido desde el perfil.
- El registro crea la cuenta en `pending_email` y responde `requiresEmailVerification`. No
  emite access token ni cookie.

### Verificación de correo y consentimiento

1. El servidor crea un token aleatorio de 32 bytes y guarda solo su SHA-256 en
   `ConsentChallenge`, con vencimiento de 24 horas.
2. El enlace apunta a `PUBLIC_WEB_URL/verificar-correo?token=...`. El frontend lo envía por
   `POST`, borra el token de la URL y no lo registra en logs.
3. Al verificar, la cuenta pasa a `pending_consent` y recibe un ticket de 30 minutos.
4. La pantalla muestra dos casillas separadas, nunca premarcadas: Términos y Privacidad.
5. Al aceptar, se guardan dos `ConsentRecord` con versión, hash, fecha del servidor, correo
   verificado y evidencia de red. Después se activa la cuenta y se crea la sesión.
6. Los tokens son de un solo uso. Reenviar el correo o volver a iniciar sesión invalida el
   anterior.
7. Si cambia una versión legal, el middleware bloquea las escrituras con
   `LEGAL_RECONSENT_REQUIRED` hasta que el usuario acepte la nueva versión en
   `/legal/aceptar`.

El detalle completo está en [`LEGAL.md`](./LEGAL.md). Los usuarios legados sin
`accountStatus` conservan el acceso; su migración a re-consentimiento sigue pendiente.

El correo de verificación usa la plantilla `microservices/email/verificationEmail.js`: emblema y
panorama de Médanos incrustados por CID, una sola llamada a la acción, enlace de respaldo,
versión texto plano y enlaces a Términos, Privacidad y Cookies. El diseño completo está en
[`DISENO-UX.md`](./DISENO-UX.md).

### Eliminación de cuenta

1. La persona autenticada abre `/eliminar-cuenta` desde la zona de peligro del perfil.
2. Escribe su contraseña actual, la palabra `ELIMINAR` y confirma que entiende las
   consecuencias.
3. El backend verifica la contraseña y rechaza la operación para roles administrativos o
   institucionales.
4. Se eliminan avatar, fotos de check-in, visitas, insignias, conversaciones, vinculación de
   Telegram, tokens y sesiones.
5. La cuenta se convierte en un tombstone: correo `deleted+<id>@falconsync.invalid`, sin
   nombre, biografía ni contraseña utilizable. El correo original queda libre para un nuevo
   registro.
6. `ConsentRecord` y `ConsentEvidence` se conservan por el plazo legal de 5 años. Se registra
   `account.deleted` en la auditoría.
7. La respuesta borra la cookie de refresco y el frontend limpia la sesión.

## Flujo del frontend

1. `provideAppInitializer` intenta `/api/auth/refresh` al arrancar con un tiempo máximo de
   12 segundos. Si no hay cookie o la API no responde, continúa como visitante.
2. El interceptor añade el access token solo a peticiones `/api`.
3. Ante un `401`, el interceptor comparte una única petición de refresh, reintenta la
   petición original y, si el refresh falla, limpia la sesión local.
4. Los guards protegen `/admin` y las rutas autenticadas. Un admin con cambio pendiente
   es redirigido a `/cambiar-contrasena`.
5. El header flotante mantiene la marca centrada, agrupa las áreas por rol en «Áreas» y
   ofrece un menú de cuenta con perfil, cambio de contraseña y salida. En móvil usa una
   hoja a pantalla completa con foco atrapado y retorno al botón de menú.
6. Al guardar nombre o apellido desde el perfil, `AuthService.updateCurrentUser` actualiza
   el header sin necesidad de recargar la sesión.

## Configuración

Variables nuevas en `projects/backend/.env.example`:

- `JWT_ACCESS_SECRET` y `JWT_REFRESH_SECRET`: obligatorias, mínimo 32 caracteres.
- `ACCESS_TOKEN_TTL_SECONDS`, `REFRESH_TOKEN_TTL_DAYS`, `BCRYPT_COST`.
- `REFRESH_COOKIE_NAME`, `COOKIE_SECURE`, `TRUST_PROXY`.
- `PUBLIC_WEB_URL`, `EMAIL_VERIFICATION_TTL_MINUTES`, `CONSENT_TICKET_TTL_MINUTES`,
  `EMAIL_RESEND_LIMIT`, `EMAIL_RESEND_WINDOW_MINUTES`.
- `CONSENT_EVIDENCE_RETENTION_DAYS`, `PENDING_ACCOUNT_TTL_DAYS`,
  `CONSENT_ANCHOR_SECRET`, `CONSENT_STORE_RAW_IP`.
- `CHECKIN_QR_SECRET`: opcional, mínimo 32 caracteres; si falta se deriva de
  `JWT_ACCESS_SECRET`. Define el QR estable de todos los POI y debe respaldarse.
- `MAIL_TRANSPORT`, `MAIL_FROM`, `MAIL_REPLY_TO`, `MAIL_OUTBOX_FILE` y `SMTP_*`.
- `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`: solo para el script de bootstrap.

El `.env` local está ignorado por Git y fue generado con secretos aleatorios. El
administrador local se creó con `npm run create-admin`; su contraseña está en ese archivo
y debe cambiarse en el primer acceso.

## Verificación

- 19 pruebas backend de autenticación, autorización y eliminación de cuenta.
- El 2026-11-28 se ejecutaron `auth.test.js`, `emailTemplates.test.js` y `legal.test.js`:
  26/26. Se añadieron pruebas de limitador HTTP, bloqueo progresivo por cuenta y detección
  de secretos de ejemplo.
- 205 pruebas backend en total, incluidas las del perfil privado, roles, conservación,
  evidencias, panoramas, consentimiento legal, plantilla de correo y seeds (verificado el
  2026-11-27).
- 121 pruebas frontend en total (verificado el 2026-11-27).
- 53 pruebas E2E con navegador real. En modo rápido: 47 aprobadas y 6 omitidas (las cinco
  del corpus RAG y el caso de los 23 lugares). La ejecución con RAG no forma parte de esta
  validación. Incluyen registro con
  nombre/apellido, verificación de correo, consentimiento separado, reutilización de enlaces,
  eliminación de cuenta con contraseña, persistencia tras recarga, logout, acceso admin, cambio
  obligatorio, bloqueo de usuario normal, CRUD de POI, perfil, avatar, check-in con foto,
  gestión de rol/estado/sesiones, navegación móvil accesible, skeletons, sticky header,
  catálogo con búsqueda/filtros/galería y las respuestas de los 23 lugares.
- `npm run verify` completo en verde el 2026-11-27: backend 205, frontend 121, build y E2E
  47 aprobadas + 6 omitidas.
- Correo de verificación probado por SMTP real con el emblema y el panorama CID (2026-11-27).
- `npm run e2e:rag` no se ejecutó en esta validación; la última referencia en verde es del
  2026-11-26 (47/48).
- `npm audit --omit=dev`: 0 vulnerabilidades en backend y frontend (verificación previa).

El contrato detallado del perfil, el avatar y las fotos está en [`PERFIL.md`](./PERFIL.md).

## Límites de acceso

La API combina tres capas:

- **Global**: 300 peticiones por minuto y por IP sobre `/api`. Responde `429` con
  `Retry-After`.
- **Por ruta**: registro, login, refresh, cambio de contraseña, borrado de cuenta,
  verificación, reenvío, consentimiento, check-in, reportes, asistente, cargas y
  vinculación tienen ventanas propias en `middlewares/rateLimiters.js`.
- **Por cuenta**: tras 5 fallos de contraseña, `POST /api/auth/login` aplica un retraso
  progresivo de 15 s, 30 s, 1 min, 2 min, 5 min, 15 min y un tope de 1 h. El estado se
  guarda en MongoDB (`LoginAttempt`) con un HMAC del correo, no el correo en claro, y
  expira a las 24 h de inactividad. Un acceso correcto limpia el contador.

Las respuestas `429` incluyen `Retry-After` y el código `RATE_LIMITED` para los límites por
IP, o `LOGIN_THROTTLED` para el bloqueo por cuenta. El bloqueo por cuenta no es permanente
y no revela si el correo existe. El limitador de login por IP no cuenta los accesos
correctos; el bloqueo por cuenta solo cuenta fallos.

Limitaciones actuales:

- Los limitadores por IP usan el almacén en memoria de `express-rate-limit`: cada instancia
  mantiene su propio contador. El bloqueo por cuenta sí se comparte si las instancias usan
  la misma base MongoDB.
- `NODE_ENV=test` desactiva los limitadores por IP; el bloqueo por cuenta sigue activo y
  tiene pruebas propias.
- Un atacante que conozca un correo puede provocar un bloqueo temporal de hasta 1 h. No hay
  CAPTCHA ni aviso automático al titular; para producción conviene añadir una notificación
  o un desafío adicional.
- No hay CAPTCHA ni MFA. Un ataque distribuido contra muchas cuentas sigue necesitando un
  proxy/WAF con límites por IP y observabilidad.
- Con `TRUST_PROXY=false` detrás de un proxy, todos los clientes comparten la IP del proxy;
  con `TRUST_PROXY=true` hay que garantizar que el proxy sobrescriba `X-Forwarded-For`.

## Límites conocidos

- No hay recuperación de contraseña ni MFA. El usuario no puede listar ni cerrar sus propias
  sesiones; solo un administrador puede revocarlas.
- No hay cambio de correo autoservicio ni exportación autoservicio de datos. La eliminación
  de cuenta con contraseña sí está disponible en `/eliminar-cuenta` para el rol `user`; las
  cuentas administrativas o institucionales se gestionan con un administrador.
- Los usuarios existentes sin `accountStatus` no están obligados a re-consentir. Antes de un
  despliegue público hay que decidir y ejecutar la migración.
- La detección de reutilización de un refresh token rechaza el token viejo, pero no
  revoca automáticamente toda la familia de sesiones.
- Los limitadores por IP se desactivan con `NODE_ENV=test`; el bloqueo progresivo por
  cuenta y la fábrica de limitadores tienen pruebas específicas, pero los umbrales no se
  ejercitan en la suite E2E.
- El almacén de los limitadores por IP es local a cada proceso; un despliegue con varias
  instancias necesita un proxy/WAF o un almacén compartido.
- La API y la interfaz administrativas permiten cambiar rol, activar/desactivar cuentas y
  revocar sesiones con reautenticación, protecciones y auditoría obligatoria.
- No hay perfiles públicos por `username`; el nombre de usuario solo se usa dentro del
  perfil privado en este corte.
- No hay lista de nombres de usuario reservados ni historial de cambios.
