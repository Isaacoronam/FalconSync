import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Sistema visual de correo. Mantiene los mismos tokens de la SPA y evita
 * fuentes, imágenes o CSS externos que Gmail y Outlook suelen bloquear.
 */
export const EMAIL_BRAND = {
  ink: '#2b1a13',
  inkSoft: '#5d4338',
  muted: '#6f5b50',
  paper: '#fbf7ef',
  cream: '#f6ecdc',
  sand: '#ead9bf',
  terracotta: '#b4532a',
  terracottaDark: '#7d3420',
  gold: '#d99a2b',
  goldDeep: '#96630f',
  surface: '#fffdf8',
  fontBody:
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  fontDisplay: "Georgia, 'Times New Roman', serif",
};

export const EMAIL_LOGO_CID = 'falconsync-logo';
export const EMAIL_BACKGROUND_CID = 'falconsync-fondo';

const emailModuleDirectory = path.dirname(fileURLToPath(import.meta.url));
const brandDirectory = path.resolve(
  emailModuleDirectory,
  '..',
  '..',
  'assets',
  'brand',
);
const logoPath = path.join(brandDirectory, 'falconsync-logo-email.png');
const backgroundPath = path.join(
  brandDirectory,
  'falconsync-fondo-email.jpg',
);

export function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function emailLogoAttachment() {
  return {
    filename: 'falconsync-logo.png',
    path: logoPath,
    cid: EMAIL_LOGO_CID,
    contentType: 'image/png',
  };
}

export function emailBackgroundAttachment() {
  return {
    filename: 'falconsync-fondo.jpg',
    path: backgroundPath,
    cid: EMAIL_BACKGROUND_CID,
    contentType: 'image/jpeg',
  };
}

export function renderEmailButton({ href, label }) {
  return `
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" align="center" style="margin:22px auto 10px;border-collapse:separate;">
      <tr>
        <td align="center" bgcolor="${EMAIL_BRAND.terracotta}" style="border-radius:999px;">
          <a class="email-button" href="${escapeHtml(href)}" style="display:inline-block;padding:14px 30px;font-family:${EMAIL_BRAND.fontBody};font-size:16px;font-weight:700;line-height:1.2;color:#fffdf8;text-decoration:none;border-radius:999px;">${escapeHtml(label)}</a>
        </td>
      </tr>
    </table>`;
}

export function renderEmailCallout({ title, bodyHtml }) {
  return `
    <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" class="email-callout" style="margin:18px 0 0;background:${EMAIL_BRAND.paper};border:1px solid ${EMAIL_BRAND.sand};border-radius:12px;border-collapse:separate;">
      <tr>
        <td style="padding:14px 16px;">
          <p class="email-text" style="margin:0 0 5px;font-family:${EMAIL_BRAND.fontBody};font-size:13px;line-height:1.5;font-weight:700;color:${EMAIL_BRAND.inkSoft};">${escapeHtml(title)}</p>
          <p class="email-muted" style="margin:0;font-family:${EMAIL_BRAND.fontBody};font-size:13px;line-height:1.55;color:${EMAIL_BRAND.muted};word-break:break-all;">${bodyHtml}</p>
        </td>
      </tr>
    </table>`;
}

export function renderEmailLayout({
  preheader,
  title,
  contentHtml,
  publicWebUrl,
  contactEmail,
}) {
  const safePreheader = escapeHtml(preheader);
  const safeTitle = escapeHtml(title);
  const baseUrl = String(publicWebUrl).replace(/\/+$/, '');
  const termsUrl = `${baseUrl}/legal/terminos`;
  const privacyUrl = `${baseUrl}/legal/privacidad`;
  const cookiesUrl = `${baseUrl}/legal/cookies`;
  const safeContact = escapeHtml(contactEmail);

  return `<!doctype html>
<html lang="es" dir="ltr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="x-apple-disable-message-reformatting">
  <meta name="format-detection" content="telephone=no,address=no,email=no,date=no,url=no">
  <meta name="color-scheme" content="light dark">
  <meta name="supported-color-schemes" content="light dark">
  <title>${safeTitle} · FalconSync</title>
  <style>
    @media screen and (max-width: 620px) {
      .email-card { width: 100% !important; border-radius: 0 !important; margin-top: -56px !important; }
      .email-pad { padding-left: 22px !important; padding-right: 22px !important; }
      .email-title { font-size: 26px !important; }
      .email-logo { width: 96px !important; height: 96px !important; }
      .email-button { display: block !important; width: 100% !important; box-sizing: border-box !important; }
      .email-footer { font-size: 12px !important; }
    }
    @media (prefers-color-scheme: dark) {
      .email-card { background: #2b1a13 !important; border-color: #5d4338 !important; }
      .email-title { color: #fbf7ef !important; }
      .email-text { color: #ead9bf !important; }
      .email-muted { color: #dcc7a9 !important; }
      .email-eyebrow { color: #e8b08a !important; }
      .email-callout { background: #3a261d !important; border-color: #5d4338 !important; }
      .email-footer { color: #dcc7a9 !important; }
      .email-link { color: #f0c9a8 !important; }
    }
  </style>
  <!--[if mso]>
  <style>
    .email-backdrop { width: 600px !important; height: 304px !important; }
    .email-card { width: 600px !important; }
  </style>
  <![endif]-->
</head>
<body class="email-bg" style="margin:0;padding:0;background:${EMAIL_BRAND.cream};">
  <div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${safePreheader}</div>
  <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" class="email-bg" style="background:${EMAIL_BRAND.cream};border-collapse:collapse;">
    <tr>
      <td align="center" style="padding:0 0 32px;">
        <img src="cid:${EMAIL_BACKGROUND_CID}" width="1400" height="709" alt="" class="email-backdrop" style="display:block;width:100%;max-width:1400px;height:auto;border:0;outline:none;text-decoration:none;margin:0 auto;">
        <table role="presentation" width="600" border="0" cellpadding="0" cellspacing="0" class="email-card" style="width:100%;max-width:600px;margin:-110px auto 0;background:${EMAIL_BRAND.surface};border:1px solid ${EMAIL_BRAND.sand};border-radius:18px;border-collapse:separate;overflow:hidden;">
          <tr>
            <td style="height:6px;background:${EMAIL_BRAND.terracotta};font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td align="center" class="email-pad" style="padding:28px 36px 0;">
              <img src="cid:${EMAIL_LOGO_CID}" width="112" height="112" alt="FalconSync" class="email-logo" style="display:block;width:112px;height:112px;border:0;outline:none;text-decoration:none;">
              <div style="width:40px;height:2px;background:${EMAIL_BRAND.gold};margin:16px auto 12px;font-size:0;line-height:0;">&nbsp;</div>
              <div class="email-eyebrow" style="font-family:${EMAIL_BRAND.fontBody};font-size:11px;line-height:1.4;letter-spacing:0.18em;text-transform:uppercase;color:${EMAIL_BRAND.goldDeep};font-weight:700;">Cuenta FalconSync</div>
            </td>
          </tr>
          <tr>
            <td align="center" class="email-pad" style="padding:18px 36px 0;">
              <h1 class="email-title" style="margin:0;font-family:${EMAIL_BRAND.fontDisplay};font-size:30px;line-height:1.22;font-weight:700;color:${EMAIL_BRAND.ink};">${safeTitle}</h1>
            </td>
          </tr>
          <tr>
            <td class="email-pad" style="padding:18px 36px 0;">
              ${contentHtml}
            </td>
          </tr>
          <tr>
            <td class="email-pad" style="padding:26px 36px 30px;">
              <div style="height:1px;background:${EMAIL_BRAND.sand};font-size:0;line-height:0;">&nbsp;</div>
              <p class="email-footer" style="margin:16px 0 0;font-family:${EMAIL_BRAND.fontBody};font-size:12px;line-height:1.6;color:${EMAIL_BRAND.muted};text-align:center;">Si no creaste esta cuenta, ignora este mensaje. No se activará nada.<br>¿Necesitas ayuda? Responde a este correo.</p>
              <p class="email-footer" style="margin:12px 0 0;font-family:${EMAIL_BRAND.fontBody};font-size:12px;line-height:1.6;color:${EMAIL_BRAND.muted};text-align:center;">
                <a class="email-link" href="${escapeHtml(termsUrl)}" style="color:${EMAIL_BRAND.terracottaDark};text-decoration:underline;">Términos</a>
                <span style="color:#c9ae86;">·</span>
                <a class="email-link" href="${escapeHtml(privacyUrl)}" style="color:${EMAIL_BRAND.terracottaDark};text-decoration:underline;">Privacidad</a>
                <span style="color:#c9ae86;">·</span>
                <a class="email-link" href="${escapeHtml(cookiesUrl)}" style="color:${EMAIL_BRAND.terracottaDark};text-decoration:underline;">Cookies</a>
              </p>
              <p class="email-footer" style="margin:14px 0 0;font-family:${EMAIL_BRAND.fontBody};font-size:11px;line-height:1.6;color:${EMAIL_BRAND.muted};text-align:center;">FalconSync · Demostración académica<br>Coro, Falcón, Venezuela<br><a class="email-link" href="mailto:${safeContact}" style="color:${EMAIL_BRAND.terracottaDark};text-decoration:underline;">${safeContact}</a></p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
