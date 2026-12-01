import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../helpers/env.js';
import { renderVerificationEmail } from '../microservices/email/verificationEmail.js';

const backendRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);
const logsDirectory = path.join(backendRoot, 'logs');
const link = `${config.app.publicWebUrl}/verificar-correo?token=PREVIEW-NO-ENVIAR`;
const template = renderVerificationEmail({
  name: 'Isaac',
  link,
  expiresHours: 24,
});

let previewHtml = template.html;
for (const attachment of template.attachments) {
  const content = await readFile(attachment.path);
  previewHtml = previewHtml.replaceAll(
    `cid:${attachment.cid}`,
    `data:${attachment.contentType ?? 'application/octet-stream'};base64,${content.toString('base64')}`,
  );
}

await mkdir(logsDirectory, { recursive: true });
const htmlPath = path.join(logsDirectory, 'email-preview.html');
const textPath = path.join(logsDirectory, 'email-preview.txt');

await writeFile(htmlPath, previewHtml, 'utf8');
await writeFile(textPath, template.text, 'utf8');

console.log(`[mail:preview] HTML: ${htmlPath}`);
console.log(`[mail:preview] Texto: ${textPath}`);
console.log(`[mail:preview] Asunto: ${template.subject}`);
