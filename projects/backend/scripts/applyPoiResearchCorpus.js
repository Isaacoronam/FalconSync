import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDB, disconnectDB } from '../databases/db.js';
import Location from '../databases/models/Location.js';
import User from '../databases/models/User.js';
import { ingestManifest, verifyCorpus } from './ingestRagCorpus.js';

const backendRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);
const manifestPaths = ['S-035.json', 'S-036.json'].map((file) =>
  path.join(backendRoot, 'corpus', 'manifests', file),
);

async function main() {
  await connectDB();

  try {
    const admin = await User.findOne({
      role: 'admin',
      isActive: true,
      mustChangePassword: false,
    });

    if (!admin) {
      throw new Error(
        'No hay un administrador operativo para ejecutar source.manage.',
      );
    }

    const historian = await User.findOne({
      role: 'historian',
      isActive: true,
    });

    if (!historian) {
      throw new Error(
        'No hay un historiador activo para verificar los derechos del corpus. Crea o activa un historiador antes de aplicar el corpus.',
      );
    }

    const publishedSlugs = await Location.distinct('slug', {
      status: 'published',
      deletedAt: null,
    });
    const expectedSlugs = [...publishedSlugs].sort();

    for (const manifestPath of manifestPaths) {
      const input = JSON.parse(await readFile(manifestPath, 'utf8'));
      const manifestSlugs = [...new Set(input.source.poiSlugs ?? [])].sort();

      if (
        manifestSlugs.length !== expectedSlugs.length ||
        manifestSlugs.some((slug, index) => slug !== expectedSlugs[index])
      ) {
        throw new Error(
          `${input.source.sourceId} no cubre los ${expectedSlugs.length} POI publicados; ` +
            'regenera el corpus antes de aplicarlo.',
        );
      }

      input.source.rightsVerifiedBy = historian._id.toString();

      const { applied, summary } = await ingestManifest({
        input,
        actor: admin,
        apply: true,
      });

      if (!applied) {
        throw new Error(`La ingesta de ${input.source.sourceId} no se aplicó.`);
      }

      console.log(
        `[rag:apply-poi] ${input.source.sourceId} aplicada: ${summary.chunkCount} fragmentos.`,
      );
    }

    const verification = await verifyCorpus();

    console.log(
      `[rag:apply-poi] corpus con ${verification.documentCount} fuentes y ` +
        `${verification.chunkCount} fragmentos.`,
    );

    if (!verification.ok) {
      console.error(
        `[rag:apply-poi] Verificación con problemas: ${verification.problems.join(' | ')}`,
      );
      process.exitCode = 1;
    }
  } finally {
    await disconnectDB();
  }
}

main().catch((error) => {
  console.error('[rag:apply-poi] Error:', error.message);
  process.exitCode = 1;
});
