// Sincroniza los ámbitos del asistente (`assistantScopes`) de los fragmentos
// activos con el manifiesto curado. No cambia texto, derechos ni versiones: solo
// alinea la visibilidad turista/técnica cuando un manifiesto ya corregido no se
// puede reingerir por una validación de derechos ajena al alcance.
//
// Uso:
//   node scripts/syncRagScopes.js --dry-run --manifest=S-024,S-025 --actor-id=<ObjectId>
//   node scripts/syncRagScopes.js --apply --manifest=S-024,S-025 --actor-id=<ObjectId>

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../databases/db.js';
import AuditLog from '../databases/models/AuditLog.js';
import SourceChunk from '../databases/models/SourceChunk.js';
import SourceDocument from '../databases/models/SourceDocument.js';
import User from '../databases/models/User.js';
import { config } from '../helpers/env.js';
import { hasCapability } from '../microservices/authorizationService.js';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function parseArguments(args) {
  const options = {
    apply: false,
    dryRun: false,
    actorId: null,
    sourceIds: [],
    allowProduction: false,
    help: false,
  };

  for (const argument of args) {
    if (argument === '--apply') {
      options.apply = true;
      continue;
    }
    if (argument === '--dry-run') {
      options.dryRun = true;
      continue;
    }
    if (argument === '--allow-production') {
      options.allowProduction = true;
      continue;
    }
    if (argument === '--help') {
      options.help = true;
      continue;
    }
    if (argument.startsWith('--actor-id=')) {
      options.actorId = argument.slice('--actor-id='.length);
      continue;
    }
    if (argument.startsWith('--manifest=')) {
      options.sourceIds = argument
        .slice('--manifest='.length)
        .split(',')
        .map((sourceId) => sourceId.trim())
        .filter(Boolean);
      continue;
    }

    throw new TypeError(`Argumento no reconocido: ${argument}`);
  }

  if (options.help) {
    return options;
  }
  if (options.apply === options.dryRun) {
    throw new TypeError('Indica exactamente --dry-run o --apply');
  }
  if (!options.sourceIds.length) {
    throw new TypeError('Indica --manifest con una o más fuentes separadas por coma');
  }
  if (!options.actorId || !mongoose.isValidObjectId(options.actorId)) {
    throw new TypeError('Indica --actor-id con un ObjectId válido');
  }

  return options;
}

function printHelp() {
  console.log(
    [
      'Sincroniza assistantScopes de fragmentos activos con su manifiesto curado.',
      '  node scripts/syncRagScopes.js --dry-run --manifest=S-024,S-025 --actor-id=<ObjectId>',
      '  node scripts/syncRagScopes.js --apply --manifest=S-024,S-025 --actor-id=<ObjectId>',
      'No modifica texto, derechos, checksums ni versiones de la fuente.',
    ].join('\n'),
  );
}

async function resolveActor(actorId) {
  const actor = await User.findOne({
    _id: actorId,
    isActive: true,
    mustChangePassword: false,
  });

  if (!actor || !hasCapability(actor, 'source.manage')) {
    throw new Error('El actor debe ser una cuenta activa con capacidad source.manage');
  }

  return actor;
}

function scopeKey(scopes) {
  return [...scopes].sort().join(',');
}

async function planSource(sourceId) {
  const manifestPath = path.join(backendRoot, 'corpus', 'manifests', `${sourceId}.json`);
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  const document = await SourceDocument.findOne({ sourceId, status: 'active' });
  const result = { sourceId, sourceStatus: document?.status ?? null, changes: [], missing: [] };

  if (!document) {
    return result;
  }

  for (const chunk of manifest.chunks) {
    const activeChunk = await SourceChunk.findOne({
      documentId: document._id,
      chunkKey: chunk.chunkKey,
    })
      .select('assistantScopes')
      .lean();

    if (!activeChunk) {
      result.missing.push(chunk.chunkKey);
      continue;
    }
    if (scopeKey(activeChunk.assistantScopes) !== scopeKey(chunk.assistantScopes)) {
      result.changes.push({
        chunkKey: chunk.chunkKey,
        from: activeChunk.assistantScopes,
        to: chunk.assistantScopes,
      });
    }
  }

  if (result.missing.length) {
    throw new Error(
      `${sourceId}: faltan fragmentos activos (${result.missing.join(', ')}); no se aplica nada`,
    );
  }

  return result;
}

async function applySource(actor, result, documentId) {
  if (!result.changes.length) {
    return;
  }

  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      for (const change of result.changes) {
        await SourceChunk.updateOne(
          { documentId, chunkKey: change.chunkKey },
          { $set: { assistantScopes: change.to } },
          { session, runValidators: true },
        );
      }

      await AuditLog.create(
        [
          {
            action: 'source.scopes.updated',
            actor: actor._id,
            actorEmail: actor.email,
            entityType: 'SourceDocument',
            entityId: documentId,
            summary: `Ámbitos del asistente sincronizados para ${result.sourceId}`,
            metadata: {
              sourceId: result.sourceId,
              chunks: result.changes.length,
              changes: result.changes.map(({ chunkKey, from, to }) => ({
                chunkKey,
                from,
                to,
              })),
            },
          },
        ],
        { session },
      );
    });
  } finally {
    await session.endSession();
  }
}

export async function runScopeSync(args) {
  const options = parseArguments(args);

  if (options.help) {
    printHelp();
    return;
  }
  if (config.nodeEnv === 'production' && options.apply && !options.allowProduction) {
    throw new Error('En producción se requiere --allow-production para aplicar');
  }

  await connectDB();

  try {
    const actor = await resolveActor(options.actorId);
    const results = [];

    for (const sourceId of options.sourceIds) {
      const result = await planSource(sourceId);

      if (options.apply && result.changes.length) {
        const document = await SourceDocument.findOne({ sourceId, status: 'active' });
        await applySource(actor, result, document._id);
      }

      results.push(result);
    }

    console.log(JSON.stringify({ mode: options.apply ? 'apply' : 'dry-run', results }, null, 2));
    return results;
  } finally {
    await disconnectDB();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  runScopeSync(process.argv.slice(2)).catch((error) => {
    console.error('[rag:sync-scopes]', error.message);
    process.exitCode = 1;
  });
}
