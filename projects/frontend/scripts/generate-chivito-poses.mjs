import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

/**
 * Genera los recortes transparentes de Chivito para la celebración.
 *
 * La hoja maestra trae un fondo gris claro y varias poses juntas. El proceso:
 * 1. Estima el color del fondo a partir del borde del recorte.
 * 2. Inunda el fondo conectado al borde con una máscara alfa suave.
 * 3. Descontamina el color de los píxeles semitransparentes para evitar halos.
 * 4. Erosiona el borde un píxel y descarta los fragmentos de poses vecinas.
 * 5. Amplía con Lanczos y aplica un enfoque moderado para pantallas retina.
 */

const root = process.cwd();
const sourcePath = path.resolve(root, 'design/source/chivito-sheet.png');
const brandDir = path.resolve(root, 'src/assets/brand');

if (!fs.existsSync(sourcePath)) {
  throw new Error(`No se encontró la hoja de personaje: ${sourcePath}`);
}

await fs.promises.mkdir(brandDir, { recursive: true });

const poses = {
  'chivito-celebration-laugh': { left: 1110, top: 0, width: 380, height: 310 },
  'chivito-celebration-surprised': { left: 1110, top: 290, width: 390, height: 280 },
  'chivito-celebration-sunglasses': { left: 1110, top: 570, width: 380, height: 230 },
  'chivito-celebration-cutout': { left: 1160, top: 810, width: 376, height: 214 },
};

const SCALE = 3;
const BACKGROUND_LIMIT = 46;
const ALPHA_START = 10;
const ALPHA_END = 42;

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function estimateBackground(data, width, height, channels) {
  const samples = [[], [], []];
  const consider = (offset) => {
    const red = data[offset];
    const green = data[offset + 1];
    const blue = data[offset + 2];

    if (
      Math.min(red, green, blue) > 198 &&
      Math.max(red, green, blue) - Math.min(red, green, blue) < 26
    ) {
      samples[0].push(red);
      samples[1].push(green);
      samples[2].push(blue);
    }
  };

  for (let x = 0; x < width; x += 1) {
    consider(x * channels);
    consider(((height - 1) * width + x) * channels);
  }
  for (let y = 0; y < height; y += 1) {
    consider(y * width * channels);
    consider((y * width + width - 1) * channels);
  }

  if (samples[0].length === 0) {
    return [240, 240, 240];
  }

  return samples.map((channel) => median(channel));
}

function alphaForDistance(distance) {
  if (distance <= ALPHA_START) {
    return 0;
  }
  if (distance >= ALPHA_END) {
    return 255;
  }

  return Math.round(((distance - ALPHA_START) / (ALPHA_END - ALPHA_START)) * 255);
}

function erodeAlpha(alpha, width, height) {
  const eroded = new Uint8Array(alpha.length);

  for (let pixel = 0; pixel < alpha.length; pixel += 1) {
    const x = pixel % width;
    const y = (pixel - x) / width;
    let value = alpha[pixel];

    if (x > 0) value = Math.min(value, alpha[pixel - 1]);
    if (x < width - 1) value = Math.min(value, alpha[pixel + 1]);
    if (y > 0) value = Math.min(value, alpha[pixel - width]);
    if (y < height - 1) value = Math.min(value, alpha[pixel + width]);

    eroded[pixel] = value;
  }

  return eroded;
}

function largestComponents(alpha, width, height, keepSmallComponents) {
  const seen = new Uint8Array(alpha.length);
  const components = [];

  for (let start = 0; start < alpha.length; start += 1) {
    if (seen[start] || alpha[start] === 0) {
      continue;
    }

    const component = [];
    const pending = [start];
    seen[start] = 1;

    while (pending.length) {
      const pixel = pending.pop();
      component.push(pixel);
      const x = pixel % width;
      const y = (pixel - x) / width;
      const neighbors = [
        x > 0 ? pixel - 1 : -1,
        x < width - 1 ? pixel + 1 : -1,
        y > 0 ? pixel - width : -1,
        y < height - 1 ? pixel + width : -1,
      ];

      for (const next of neighbors) {
        if (next >= 0 && !seen[next] && alpha[next] > 0) {
          seen[next] = 1;
          pending.push(next);
        }
      }
    }

    components.push(component);
  }

  const largest = Math.max(...components.map((component) => component.length));
  const keep = new Uint8Array(alpha.length);

  for (const component of components) {
    const isExtra = keepSmallComponents && component.length > 300;

    if (component.length === largest || isExtra) {
      for (const pixel of component) {
        keep[pixel] = 1;
      }
    }
  }

  return keep;
}

async function buildPose(name, box) {
  const { data, info } = await sharp(sourcePath)
    .extract(box)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const background = estimateBackground(data, width, height, channels);
  const pixelCount = width * height;
  const distances = new Float32Array(pixelCount);

  for (let pixel = 0; pixel < pixelCount; pixel += 1) {
    const offset = pixel * channels;
    const red = data[offset] - background[0];
    const green = data[offset + 1] - background[1];
    const blue = data[offset + 2] - background[2];
    distances[pixel] = Math.sqrt(red * red + green * green + blue * blue);
  }

  const visited = new Uint8Array(pixelCount);
  const queue = [];
  const enqueue = (x, y) => {
    const pixel = y * width + x;

    if (visited[pixel] || distances[pixel] >= BACKGROUND_LIMIT) {
      return;
    }

    visited[pixel] = 1;
    queue.push(pixel);
  };

  for (let x = 0; x < width; x += 1) {
    enqueue(x, 0);
    enqueue(x, height - 1);
  }
  for (let y = 0; y < height; y += 1) {
    enqueue(0, y);
    enqueue(width - 1, y);
  }

  for (let index = 0; index < queue.length; index += 1) {
    const pixel = queue[index];
    const x = pixel % width;
    const y = (pixel - x) / width;

    if (x > 0) enqueue(x - 1, y);
    if (x < width - 1) enqueue(x + 1, y);
    if (y > 0) enqueue(x, y - 1);
    if (y < height - 1) enqueue(x, y + 1);
  }

  const alpha = new Uint8Array(pixelCount);
  for (let pixel = 0; pixel < pixelCount; pixel += 1) {
    alpha[pixel] = visited[pixel] ? alphaForDistance(distances[pixel]) : 255;
  }

  const eroded = erodeAlpha(alpha, width, height);
  const keep = largestComponents(eroded, width, height, name === 'chivito-celebration-surprised');
  const rgba = Buffer.alloc(pixelCount * 4);

  for (let pixel = 0; pixel < pixelCount; pixel += 1) {
    const sourceOffset = pixel * channels;
    const targetOffset = pixel * 4;
    let red = data[sourceOffset];
    let green = data[sourceOffset + 1];
    let blue = data[sourceOffset + 2];
    const value = keep[pixel] ? eroded[pixel] : 0;
    const coverage = value / 255;

    if (coverage > 0.12 && coverage < 1) {
      // Deshace la mezcla con el fondo claro del borde.
      red = Math.max(0, Math.min(255, (red - (1 - coverage) * background[0]) / coverage));
      green = Math.max(0, Math.min(255, (green - (1 - coverage) * background[1]) / coverage));
      blue = Math.max(0, Math.min(255, (blue - (1 - coverage) * background[2]) / coverage));
    }

    rgba[targetOffset] = Math.round(red);
    rgba[targetOffset + 1] = Math.round(green);
    rgba[targetOffset + 2] = Math.round(blue);
    rgba[targetOffset + 3] = value;
  }

  const targetWidth = Math.round(width * SCALE);
  const output = await sharp(rgba, { raw: { width, height, channels: 4 } })
    .resize({ width: targetWidth, kernel: 'lanczos3' })
    .sharpen({ sigma: 0.9, m1: 0.55, m2: 0.35 })
    .webp({ quality: 95, alphaQuality: 100, effort: 6, smartSubsample: true })
    .toBuffer();

  await fs.promises.writeFile(path.join(brandDir, `${name}.webp`), output);
  const metadata = await sharp(output).metadata();

  console.log(
    `${name}: ${metadata.width}x${metadata.height} (${(output.length / 1024).toFixed(1)} KB)`,
  );
}

for (const [name, box] of Object.entries(poses)) {
  await buildPose(name, box);
}

console.log('[brand:poses] Recortes transparentes de celebración generados.');
