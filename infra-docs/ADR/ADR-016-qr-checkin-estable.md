# ADR-016 — QR de check-in estable, reimprimible e invalidable

| Campo | Valor |
|---|---|
| Estado | Aceptada e implementada |
| Fecha | 2026-12-08 |
| Decisores | Responsable del proyecto |
| Relacionados | [`../anexos/AVENTURAS.md`](../anexos/AVENTURAS.md), [`../PRODUCTO.md`](../PRODUCTO.md), [`../REQUISITOS.md`](../REQUISITOS.md), [`../anexos/RBAC.md`](../anexos/RBAC.md) |

## Contexto

El check-in por QR se diseñó con un token aleatorio de 32 bytes y un único hash en
`Location.checkInTokenHash`. Cada llamada a `POST /api/admin/locations/:id/qr/rotate` generaba
un token nuevo e invalidaba el anterior. El administrador solo veía el QR una vez; si perdía el
archivo o necesitaba otra copia, debía rotar y el QR pegado en el lugar dejaba de funcionar.

Eso producía dos problemas operativos:

- un visitante nuevo en el lugar no podía hacer check-in con el QR que estaba colocado;
- el administrador no podía reimprimir sin romper el código existente.

Además, el escáner del frontend dependía exclusivamente de `BarcodeDetector`, disponible en
macOS, ChromeOS y Android, pero no en Edge/Chrome de Windows, Firefox o Safari. El botón de
cámara quedaba deshabilitado en esos navegadores y la entrada manual por JSON no era un
reemplazo usable. El servicio de sesión del check-in imponía además un TTL de 15 minutos que
descartaba el token aunque el QR siguiera siendo válido en el servidor.

## Decisión

- El token se calcula con HMAC-SHA256 a partir de `locationId`, `checkInTokenVersion` y
  `CHECKIN_QR_SECRET` (o una clave derivada de `JWT_ACCESS_SECRET` si el secreto dedicado no
  está definido). El mismo lugar y la misma versión producen siempre el mismo QR.
- Se sigue persistiendo el hash SHA-256 en `Location.checkInTokenHash`; el token en claro nunca
  se guarda. El hash permite validar los QR antiguos y sirve de respaldo si el secreto cambia.
- `POST /api/admin/locations/:id/qr` genera o reimprime el QR vigente. Es idempotente y no
  invalida las copias existentes.
- `POST /api/admin/locations/:id/qr/rotate` es la única invalidación explícita: incrementa la
  versión, reemplaza el hash, registra `location.qr.rotated` y exige confirmación en la UI.
- La primera emisión registra `location.qr.generated`; las reimpresiones no generan auditoría
  para no llenar el historial.
- El servidor acepta el token estable calculado o el token legado persistido en el hash. No se
  requiere migración de datos ni reimprimir los QR existentes.
- El cliente elimina el TTL de 15 minutos y conserva el token en memoria hasta consumirlo o
  limpiarlo.
- El escáner usa `jsQR` para decodificar la cámara en todos los navegadores y añade la subida
  de una foto del QR. `BarcodeDetector` deja de ser requisito.
- El rate limit de check-in se aplica por usuario autenticado, no por IP.
- El QR mantiene el payload JSON actual (`type`, `locationId`, `token`) para no atarlo al
  dominio mientras el subdominio definitivo sigue pendiente. El parser sigue aceptando URLs de
  check-in con el token en el fragmento.

## Consecuencias

- El administrador puede reimprimir y descargar el QR cuantas veces necesite sin romper el que
  está colocado. Un visitante nuevo puede usar cualquier copia impresa.
- Los QR emitidos con el esquema anterior siguen funcionando hasta que se invalide el lugar.
- `checkInTokenVersion` cambia de significado: ya no cuenta rotaciones, sino generaciones
  estables; solo incrementa al invalidar.
- `CHECKIN_QR_SECRET` se convierte en una dependencia operativa. Si se cambia, las copias
  antiguas siguen validando por el hash, pero una reimpresión puede producir un QR distinto.
  Debe respaldarse.
- El escáner funciona en Edge, Firefox y Safari; la cámara sigue exigiendo HTTPS fuera de
  localhost.
- El bundle del frontend incorpora `jsqr` en el chunk lazy del escáner.
- Se actualizan pruebas de backend, frontend y E2E: reimpresión idempotente, invalidación
  explícita, foto del QR y QR legado.
- No se cambia el número de check-ins por usuario y lugar, ni la geocerca, ni las insignias.

## Alternativas consideradas

- **Varios tokens activos por lugar**: cada generación añade un hash válido y los anteriores
  siguen funcionando. Es más simple criptográficamente, pero deja de ser literalmente «un QR
  por lugar» y complica la administración de copias.
- **Guardar el token en claro o cifrado**: permite reimprimir exacto, pero expone el token en
  la base o exige gestión de claves adicional. El HMAC evita ambos.
- **Eliminar el token y usar solo la geocerca**: simplifica el QR, pero debilita la prueba de
  presencia física y permite construir el código desde cualquier lugar.
- **Cambiar el QR a una URL**: permite usar la cámara nativa del teléfono, pero ata el QR
  impreso al dominio actual. Se pospone hasta que el subdominio definitivo esté aprobado y
  existan redirecciones desde el anterior.
