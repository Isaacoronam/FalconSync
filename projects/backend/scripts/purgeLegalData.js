import { connectDB, disconnectDB } from '../databases/db.js';
import { config } from '../helpers/env.js';
import User from '../databases/models/User.js';
import RefreshSession from '../databases/models/RefreshSession.js';
import ConsentChallenge from '../databases/models/ConsentChallenge.js';
import ConsentEvidence from '../databases/models/ConsentEvidence.js';
import ConsentRecord from '../databases/models/ConsentRecord.js';

const CHALLENGE_RETENTION_DAYS = 30;

function daysAgo(days) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

async function purgePendingAccounts() {
  const cutoff = daysAgo(config.legal.pendingAccountTtlDays);
  const users = await User.find({
    accountStatus: 'pending_email',
    createdAt: { $lt: cutoff },
  }).select('_id email');

  if (users.length === 0) {
    return 0;
  }

  const ids = users.map((user) => user._id);

  await Promise.all([
    RefreshSession.deleteMany({ user: { $in: ids } }),
    ConsentChallenge.deleteMany({ user: { $in: ids } }),
    ConsentEvidence.deleteMany({ user: { $in: ids } }),
    ConsentRecord.deleteMany({ user: { $in: ids } }),
  ]);
  await User.deleteMany({ _id: { $in: ids } });

  console.log(
    `[legal] ${users.length} cuentas pendientes eliminadas: ${users
      .map((user) => user.email)
      .join(', ')}`,
  );

  return users.length;
}

async function purgeExpiredConsent() {
  const cutoff = daysAgo(config.legal.evidenceRetentionDays);
  const records = await ConsentRecord.find({ acceptedAt: { $lt: cutoff } }).select(
    '_id evidence',
  );

  if (records.length === 0) {
    return { records: 0, evidence: 0 };
  }

  const evidenceIds = [...new Set(records.map((record) => String(record.evidence)))];
  const recordIds = records.map((record) => record._id);

  await ConsentRecord.deleteMany({ _id: { $in: recordIds } });

  const stillReferenced = await ConsentRecord.distinct('evidence', {
    evidence: { $in: evidenceIds },
  });
  const removable = evidenceIds.filter(
    (id) => !stillReferenced.some((referenced) => String(referenced) === id),
  );
  const evidence = await ConsentEvidence.deleteMany({ _id: { $in: removable } });

  return { records: records.length, evidence: evidence.deletedCount ?? 0 };
}

async function purgeOldChallenges() {
  const cutoff = daysAgo(CHALLENGE_RETENTION_DAYS);
  const result = await ConsentChallenge.deleteMany({
    $or: [
      { usedAt: { $lt: cutoff } },
      { usedAt: null, expiresAt: { $lt: cutoff } },
    ],
  });

  return result.deletedCount ?? 0;
}

async function main() {
  await connectDB();

  try {
    const pendingUsers = await purgePendingAccounts();
    const consent = await purgeExpiredConsent();
    const challenges = await purgeOldChallenges();

    console.log(
      `[legal] Purga completada: ${pendingUsers} cuentas pendientes, ` +
        `${consent.records} consentimientos y ${consent.evidence} evidencias vencidas, ` +
        `${challenges} tokens antiguos.`,
    );
  } finally {
    await disconnectDB();
  }
}

main().catch(async (error) => {
  console.error('[legal] No se pudo ejecutar la purga:', error);
  await disconnectDB().catch(() => undefined);
  process.exitCode = 1;
});
