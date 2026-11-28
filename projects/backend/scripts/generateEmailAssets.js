import path from 'node:path';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { EMAIL_BRAND } from '../microservices/email/emailLayout.js';

/**
 * Genera los recursos binarios del correo a partir de las fuentes de marca:
 * - `falconsync-logo-source.png` (PNG limpio y transparente) → logo de 224 px
 *   para verse nítido a 112 px en pantallas de alta densidad.
 * - `fondo-medanos.webp` de la SPA → panorama de 1400 px con un degradado
 *   final hacia el crema del correo, para que el fondo se funda con la página.
 *
 * El logo de origen se prepara una sola vez desde el export del emblema:
 * se recorta el tablero de transparencia y se guarda a 512 px. Si cambia la
 * marca, sustituye `falconsync-logo-source.png` por el nuevo PNG limpio.
 */
const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(scriptDirectory, '..');
const brandDirectory = path.join(backendRoot, 'assets', 'brand');
const logoSource = path.join(brandDirectory, 'falconsync-logo-source.png');
const logoOutput = path.join(brandDirectory, 'falconsync-logo-email.png');
const backgroundSource = path.resolve(
  backendRoot,
  '..',
  'frontend',
  'src',
  'assets',
  'images',
  'fondo-medanos.webp',
);
const backgroundOutput = path.join(
  brandDirectory,
  'falconsync-fondo-email.jpg',
);

const LOGO_SIZE = 224;
const BACKGROUND_WIDTH = 1400;

await mkdir(brandDirectory, { recursive: true });

const logo = await sharp(logoSource)
  .resize(LOGO_SIZE, LOGO_SIZE, {
    fit: 'contain',
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  })
  .png({
    palette: true,
    colours: 256,
    compressionLevel: 9,
    adaptiveFiltering: true,
    strip: true,
  })
  .toFile(logoOutput);

const backgroundMetadata = await sharp(backgroundSource).metadata();
const cropTop = Math.round(backgroundMetadata.height * 0.1);
const backgroundHeight = Math.round(
  ((backgroundMetadata.height - cropTop) / backgroundMetadata.width) *
    BACKGROUND_WIDTH,
);
const backgroundBase = await sharp(backgroundSource)
  .extract({
    left: 0,
    top: cropTop,
    width: backgroundMetadata.width,
    height: backgroundMetadata.height - cropTop,
  })
  .resize(BACKGROUND_WIDTH, backgroundHeight, { fit: 'cover' })
  .toBuffer();

const fade = `<svg width="${BACKGROUND_WIDTH}" height="${backgroundHeight}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="86%" stop-color="${EMAIL_BRAND.cream}" stop-opacity="0"/>
      <stop offset="95%" stop-color="${EMAIL_BRAND.cream}" stop-opacity="0.6"/>
      <stop offset="100%" stop-color="${EMAIL_BRAND.cream}" stop-opacity="1"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#fade)"/>
</svg>`;

const background = await sharp(backgroundBase)
  .composite([{ input: Buffer.from(fade), top: 0, left: 0 }])
  .jpeg({ quality: 70, mozjpeg: true, chromaSubsampling: '4:2:0' })
  .toFile(backgroundOutput);

const toKb = (bytes) => `${Math.round(bytes / 1024)} KB`;

console.log(
  `[mail:assets] Logo ${LOGO_SIZE}×${LOGO_SIZE} en ${logoOutput} (${toKb(logo.size)})`,
);
console.log(
  `[mail:assets] Fondo ${BACKGROUND_WIDTH}×${backgroundHeight} en ${backgroundOutput} (${toKb(background.size)})`,
);
