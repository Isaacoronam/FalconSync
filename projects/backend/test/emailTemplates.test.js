import assert from 'node:assert/strict';
import { access, stat } from 'node:fs/promises';
import { describe, it } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET =
  'test-access-secret-with-more-than-32-characters';
process.env.JWT_REFRESH_SECRET =
  'test-refresh-secret-with-more-than-32-characters';

const { renderVerificationEmail } = await import(
  '../microservices/email/verificationEmail.js'
);
const { EMAIL_LOGO_CID, EMAIL_BACKGROUND_CID } = await import(
  '../microservices/email/emailLayout.js'
);

const LINK =
  'http://localhost:4200/verificar-correo?token=token-de-prueba-seguro';

describe('Plantilla de correo de verificación', () => {
  it('genera asunto, texto, HTML, el logo y el fondo adjuntos', async () => {
    const template = renderVerificationEmail({
      name: 'Isaac',
      link: LINK,
      expiresHours: 24,
    });

    assert.equal(template.subject, 'Confirma tu correo · FalconSync');
    assert.match(template.text, /Hola, Isaac\./);
    assert.match(template.text, /Verifica tu correo:/);
    assert.ok(template.text.includes(LINK));
    assert.match(template.text, /24 horas/);
    assert.match(template.text, /Demostración académica/);
    assert.equal(template.attachments.length, 2);

    const [logo, background] = template.attachments;
    assert.equal(logo.cid, EMAIL_LOGO_CID);
    assert.equal(logo.contentType, 'image/png');
    assert.match(logo.path, /assets[\\/]brand[\\/]falconsync-logo-email\.png$/);
    assert.equal(background.cid, EMAIL_BACKGROUND_CID);
    assert.equal(background.contentType, 'image/jpeg');
    assert.match(
      background.path,
      /assets[\\/]brand[\\/]falconsync-fondo-email\.jpg$/,
    );

    await access(logo.path);
    await access(background.path);

    const totalBytes = (await stat(logo.path)).size +
      (await stat(background.path)).size;
    // Gmail recorta los mensajes de más de 102 KB. Los adjuntos viajan en
    // base64 (≈33 % más), así que el presupuesto binario debe quedar holgado.
    assert.ok(
      totalBytes < 70 * 1024,
      `Los adjuntos pesan ${totalBytes} bytes; el correo superaría el límite de Gmail`,
    );
  });

  it('incluye la estructura de marca, el fondo, el CTA y los enlaces legales', () => {
    const { html } = renderVerificationEmail({
      name: 'Isaac',
      link: LINK,
      expiresHours: 24,
    });

    assert.match(html, /<html lang="es"/);
    assert.match(html, /role="presentation"/);
    assert.ok(html.includes(`cid:${EMAIL_LOGO_CID}`));
    assert.ok(html.includes(`cid:${EMAIL_BACKGROUND_CID}`));
    assert.match(html, /class="email-backdrop"/);
    assert.match(html, /margin:-110px auto 0/);
    assert.match(html, /Verificar mi correo/);
    assert.match(html, /#b4532a/);
    assert.match(html, /legal\/terminos/);
    assert.match(html, /legal\/privacidad/);
    assert.match(html, /legal\/cookies/);
    assert.match(html, /Gracias por ser parte de FalconSync/);
    assert.match(html, /Demostración académica/);
    assert.match(html, /Coro, Falcón, Venezuela/);
    assert.doesNotMatch(html, /<script/i);
    assert.doesNotMatch(html, /<img[^>]+src="https?:/i);
  });

  it('escapa el nombre y el enlace en el HTML', () => {
    const { html } = renderVerificationEmail({
      name: '<script>alert(1)</script>',
      link: 'http://localhost:4200/x?token=a&b=<c>',
      expiresHours: 1,
    });

    assert.ok(!html.includes('<script>alert(1)</script>'));
    assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    assert.match(html, /token=a&amp;b=&lt;c&gt;/);
  });

  it('usa singular cuando el enlace vence en una hora', () => {
    const template = renderVerificationEmail({
      name: 'Isaac',
      link: LINK,
      expiresHours: 1,
    });

    assert.match(template.text, /1 hora/);
    assert.doesNotMatch(template.text, /1 horas/);
  });
});
