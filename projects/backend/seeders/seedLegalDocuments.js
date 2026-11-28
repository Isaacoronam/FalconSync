import { connectDB, disconnectDB } from '../databases/db.js';
import {
  ensureLegalDocuments,
  getPublishedDocuments,
} from '../microservices/legal/legalService.js';

async function main() {
  await connectDB();

  try {
    await ensureLegalDocuments();
    const documents = await getPublishedDocuments();

    console.log(
      `[legal] ${documents.length} documentos publicados: ${documents
        .map((document) => `${document.slug}@${document.version}`)
        .join(', ')}`,
    );
  } finally {
    await disconnectDB();
  }
}

main().catch((error) => {
  console.error('[legal] No se pudieron publicar los documentos:', error);
  process.exitCode = 1;
});
