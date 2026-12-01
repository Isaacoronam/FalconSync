import { config } from '../../helpers/env.js';
import {
  EMAIL_BRAND,
  emailBackgroundAttachment,
  emailLogoAttachment,
  escapeHtml,
  renderEmailButton,
  renderEmailCallout,
  renderEmailLayout,
} from './emailLayout.js';

/**
 * Correo de verificación. La persona solo tiene que confirmar su dirección;
 * el resto del flujo legal se explica en una frase y se completa después.
 */
export function renderVerificationEmail({ name, link, expiresHours }) {
  const safeName = escapeHtml(name);
  const safeLink = escapeHtml(link);
  const timeLabel = `${expiresHours} ${expiresHours === 1 ? 'hora' : 'horas'}`;
  const publicWebUrl = config.app.publicWebUrl;
  const contactEmail = config.mail.replyTo;
  const subject = 'Confirma tu correo · FalconSync';
  const preheader = `Activa tu cuenta y explora el patrimonio de Coro. El enlace vence en ${timeLabel}.`;

  const contentHtml = `
    <p class="email-text" style="margin:0 0 12px;font-family:${EMAIL_BRAND.fontBody};font-size:16px;line-height:1.6;color:${EMAIL_BRAND.inkSoft};">Hola, ${safeName}.</p>
    <p class="email-text" style="margin:0;font-family:${EMAIL_BRAND.fontBody};font-size:16px;line-height:1.6;color:${EMAIL_BRAND.inkSoft};">Solo falta confirmar que este correo es tuyo para activar tu cuenta de FalconSync.</p>
    ${renderEmailButton({ href: link, label: 'Verificar mi correo' })}
    <p class="email-muted" style="margin:0;font-family:${EMAIL_BRAND.fontBody};font-size:13px;line-height:1.55;color:${EMAIL_BRAND.muted};text-align:center;">El enlace vence en ${timeLabel} y solo puede usarse una vez.</p>
    ${renderEmailCallout({
      title: '¿No funciona el botón?',
      bodyHtml: `Copia este enlace:<br><a class="email-link" href="${safeLink}" style="color:${EMAIL_BRAND.terracottaDark};text-decoration:underline;">${safeLink}</a>`,
    })}
    <p class="email-text" style="margin:18px 0 0;font-family:${EMAIL_BRAND.fontBody};font-size:15px;line-height:1.6;color:${EMAIL_BRAND.inkSoft};">Después aceptarás los Términos y la Política de Privacidad en dos casillas separadas.</p>
    <p class="email-closing" style="margin:20px 0 0;font-family:${EMAIL_BRAND.fontDisplay};font-size:15px;line-height:1.5;font-style:italic;color:${EMAIL_BRAND.terracottaDark};text-align:center;">Gracias por ser parte de FalconSync.</p>`;

  const html = renderEmailLayout({
    preheader,
    title: 'Verifica tu correo',
    contentHtml,
    publicWebUrl,
    contactEmail,
  });

  const text = [
    `Hola, ${name}.`,
    '',
    'Solo falta confirmar que este correo es tuyo para activar tu cuenta de FalconSync.',
    '',
    'Verifica tu correo:',
    link,
    '',
    `El enlace vence en ${timeLabel} y solo puede usarse una vez.`,
    '',
    'Después aceptarás los Términos y la Política de Privacidad en dos casillas separadas.',
    '',
    'Gracias por ser parte de FalconSync.',
    '',
    'Si no creaste esta cuenta, ignora este mensaje. No se activará nada.',
    '¿Necesitas ayuda? Responde a este correo.',
    '',
    `Términos: ${publicWebUrl}/legal/terminos`,
    `Privacidad: ${publicWebUrl}/legal/privacidad`,
    `Cookies: ${publicWebUrl}/legal/cookies`,
    '',
    `FalconSync · Demostración académica · Coro, Falcón, Venezuela`,
    contactEmail,
  ].join('\n');

  return {
    subject,
    text,
    html,
    attachments: [emailLogoAttachment(), emailBackgroundAttachment()],
  };
}
