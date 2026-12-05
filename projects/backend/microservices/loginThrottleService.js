import { createHmac } from 'node:crypto';
import LoginAttempt from '../databases/models/LoginAttempt.js';
import { config } from '../helpers/env.js';
import { normalizeEmail } from '../helpers/validation.js';

const RETENTION_MS = 24 * 60 * 60 * 1000;
const MAX_LOCK_SECONDS = 60 * 60;
const LOCK_SCHEDULE_SECONDS = [0, 0, 0, 0, 0, 15, 30, 60, 120, 300, 900];

export function throttleKey(email) {
  return createHmac('sha256', config.auth.accessSecret)
    .update(normalizeEmail(email))
    .digest('hex');
}

export function lockSecondsForFailures(failures) {
  if (!Number.isInteger(failures) || failures < 5) {
    return 0;
  }

  if (failures >= 15) {
    return MAX_LOCK_SECONDS;
  }

  return LOCK_SCHEDULE_SECONDS[Math.min(failures, 10)];
}

export async function getLoginLock(email) {
  const attempt = await LoginAttempt.findOne({ key: throttleKey(email) })
    .select('lockedUntil')
    .lean();
  const remainingMs = attempt?.lockedUntil
    ? new Date(attempt.lockedUntil).getTime() - Date.now()
    : 0;

  if (remainingMs <= 0) {
    return { locked: false, retryAfterSeconds: 0 };
  }

  return {
    locked: true,
    retryAfterSeconds: Math.ceil(remainingMs / 1000),
  };
}

export async function registerLoginFailure(email) {
  const key = throttleKey(email);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + RETENTION_MS);
  let attempt;

  try {
    attempt = await LoginAttempt.findOneAndUpdate(
      { key },
      {
        $inc: { failures: 1 },
        $set: { lastFailureAt: now, expiresAt },
        $setOnInsert: { lockedUntil: null },
      },
      {
        upsert: true,
        returnDocument: 'after',
        setDefaultsOnInsert: true,
        lean: true,
      },
    );
  } catch (error) {
    // Dos intentos simultáneos pueden competir por el upsert inicial.
    if (error?.code !== 11000) {
      throw error;
    }

    attempt = await LoginAttempt.findOneAndUpdate(
      { key },
      {
        $inc: { failures: 1 },
        $set: { lastFailureAt: now, expiresAt },
      },
      { returnDocument: 'after', lean: true },
    );
  }

  const failures = attempt?.failures ?? 1;
  const lockSeconds = lockSecondsForFailures(failures);

  if (lockSeconds === 0) {
    return { failures, lockedUntil: null, retryAfterSeconds: 0 };
  }

  const lockedUntil = new Date(now.getTime() + lockSeconds * 1000);

  await LoginAttempt.updateOne(
    { key, failures },
    { $set: { lockedUntil } },
  );

  return {
    failures,
    lockedUntil,
    retryAfterSeconds: lockSeconds,
  };
}

export async function clearLoginFailures(email) {
  await LoginAttempt.deleteOne({ key: throttleKey(email) });
}
