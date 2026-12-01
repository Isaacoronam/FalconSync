import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDB, disconnectDB } from '../databases/db.js';
import Adventure from '../databases/models/Adventure.js';
import Location from '../databases/models/Location.js';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifestPath = path.resolve(
  backendRoot,
  '../frontend/src/assets/images/locations/manifest.json',
);

function filenameOf(url) {
  return typeof url === 'string' ? url.split('/').pop() : null;
}

async function main() {
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  const pending = new Set(
    manifest.images
      .filter((image) => image.status !== 'credited')
      .map((image) => image.file),
  );
  const violations = [];

  await connectDB();

  try {
    const locations = await Location.find({
      status: 'published',
      images: { $exists: true, $ne: [] },
    }).select('title slug images');

    for (const location of locations) {
      for (const image of location.images) {
        if (pending.has(filenameOf(image))) {
          violations.push(
            `POI publicado "${location.title}" (${location.slug}) usa ${image} sin derechos verificados`,
          );
        }
      }
    }

    const adventures = await Adventure.find({
      status: 'published',
    }).select('title slug coverImage badge');

    for (const adventure of adventures) {
      for (const image of [adventure.coverImage, adventure.badge?.image]) {
        if (image && pending.has(filenameOf(image))) {
          violations.push(
            `Aventura publicada "${adventure.title}" (${adventure.slug}) usa ${image} sin derechos verificados`,
          );
        }
      }
    }
  } finally {
    await disconnectDB();
  }

  if (violations.length > 0) {
    console.error('[assets] Se encontraron imágenes sin derechos verificados:');
    for (const violation of violations) {
      console.error(` - ${violation}`);
    }
    process.exitCode = 1;
    return;
  }

  console.log(
    `[assets] Sin imágenes pendientes publicadas. Inventario: ${pending.size} archivos pendientes excluidos.`,
  );
}

main().catch(async (error) => {
  console.error('[assets] No se pudo auditar el inventario:', error);
  await disconnectDB().catch(() => undefined);
  process.exitCode = 1;
});
