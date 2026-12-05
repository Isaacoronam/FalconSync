# ADR-010 — Consentimiento legal demostrable y verificación de correo

| Campo | Valor |
|---|---|
| Fecha | 2026-11-27 |
| Estado | Aceptada e implementada |
| Decisores | Equipo FalconSync (Isaac Martínez, Ángel Delmoral, Ángel Villanueva, Luis Romero) |
| Contexto | Prototipo académico de patrimonio para Santa Ana de Coro |
| Documentos | [`../LEGAL.md`](../anexos/LEGAL.md), [`../AUTENTICACION.md`](../anexos/AUTENTICACION.md), [`../ASSETS-RIGHTS.md`](../anexos/ASSETS-RIGHTS.md) |

## Contexto

FalconSync publica documentos legales y recibe datos personales de personas que se registran.
La aceptación debe poder demostrarse después, aunque el usuario borre su cuenta, el documento
cambie o alguien altere la base. Un checkbox sin evidencia no basta para una reclamación ante
una autoridad.

Además, el correo del usuario debe ser verificable: validar el formato no prueba propiedad.

## Decisión

1. **Documentos versionados e inmutables.** Cada texto legal se publica como
   `LegalDocument` con `slug`, `version`, `effectiveAt` y `contentHash` SHA-256. Cambiar el
   texto exige una versión nueva; el arranque falla si el hash no coincide.
2. **Verificar antes de consentir.** El alta sigue
   `pending_email → pending_consent → active`. No se crea sesión ni se activa la cuenta sin
   correo verificado.
3. **Tokens de un solo uso.** El enlace de verificación y el ticket de consentimiento son
   aleatorios de 32 bytes; en la base solo se guarda su SHA-256. Vencen a las 24 h y 30 min
   respectivamente.
4. **Aceptación separada.** Términos y Privacidad tienen casillas independientes, nunca
   premarcadas. Se registran dos `ConsentRecord`.
5. **Evidencia append-only.** `ConsentRecord` guarda usuario, correo verificado, documento,
   versión, hash, fecha/hora del servidor, método, IP hash y agente. `ConsentEvidence` separa
   la IP completa (opcional, con `select: false`). No hay endpoints de edición o borrado.
6. **Anclas diarias.** Un `ConsentAnchor` resume el día con un root de Merkle y un HMAC
   encadenado al ancla anterior. La verificación recalcula el root y detecta alteraciones.
7. **Re-consentimiento.** Si cambia el perfil legal vigente, `authenticate` bloquea las
   escrituras con `LEGAL_RECONSENT_REQUIRED`. Las lecturas y `/api/legal/*` siguen abiertas
   para completar la aceptación.
8. **Correo con transporte intercambiable.** Desarrollo/demo usa un buzón local
   (`logs/mail-outbox.jsonl`); producción exige SMTP y falla al arrancar si queda en `outbox`.
9. **Minimización.** No se piden RIF, cédula, teléfono, domicilio ni fecha de nacimiento. El
   check-in se guarda redondeado y las imágenes se re-codifican sin EXIF/GPS.

## Consecuencias

- El registro deja de crear sesión inmediata: la persona debe abrir el correo y aceptar los
  documentos. Es más fricción, pero la prueba es mucho más fuerte.
- Los tests y E2E usan el mismo flujo; en E2E el buzón local permite leer el enlace sin un
  proveedor real.
- Los usuarios legados sin `accountStatus` conservan el acceso. Su migración a
  re-consentimiento queda pendiente y debe decidirse antes de publicar.
- La evidencia de consentimiento se conserva hasta 5 años. La purga se ejecuta con
  `npm --prefix projects/backend run legal:purge`.
- Un cambio de texto sin subir versión rompe el arranque de forma deliberada.

## Alternativas descartadas

- **Guardar solo un booleano `acceptedTerms`.** No permite demostrar qué texto, versión ni
  fecha se aceptó.
- **Aceptar primero y verificar después.** Más simple, pero el consentimiento queda atado a un
  correo cuya propiedad no se probó.
- **Enviar el token en claro a la base.** Un volcado de MongoDB permitiría reutilizarlo.
- **Registrar el consentimiento en el frontend.** El cliente puede mentir; la fecha y la
  evidencia deben generarse en el servidor.
- **Editar el documento publicado.** Rompe la correspondencia entre el hash aceptado y el
  texto mostrado.

## Verificación

- `test/auth.test.js`: alta, verificación, consentimiento separado, replay y login pendiente.
- `test/legal.test.js`: documentos, evidencia, versiones, re-consentimiento, anclas,
  certificado, exportación y detección de alteraciones.
- E2E: registro con verificación y consentimiento, login, sesión persistente y flujo legal.
