import { connectDB, disconnectDB } from '../databases/db.js';
import {
  createAnchor,
  verifyAnchor,
} from '../microservices/legal/legalService.js';

function argument(name) {
  const index = process.argv.indexOf(name);

  return index >= 0 ? process.argv[index + 1] : null;
}

function yesterdayUtc() {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

async function main() {
  await connectDB();

  try {
    const verifyId = argument('--verify');

    if (verifyId) {
      const result = await verifyAnchor(verifyId);
      console.log(JSON.stringify(result, null, 2));
      return;
    }

    const dayKey = argument('--day') ?? yesterdayUtc();
    const anchor = await createAnchor(dayKey, {
      allowCurrentDay: process.argv.includes('--allow-current-day'),
    });

    console.log(JSON.stringify(anchor, null, 2));
  } finally {
    await disconnectDB();
  }
}

main().catch((error) => {
  console.error('[legal] No se pudo crear o verificar el ancla:', error);
  process.exitCode = 1;
});
