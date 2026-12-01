import crypto from 'node:crypto';
import { HttpError } from '../helpers/HttpError.js';
import ChannelLink from '../databases/models/ChannelLink.js';
import ChannelLinkCode from '../databases/models/ChannelLinkCode.js';
import CheckIn from '../databases/models/CheckIn.js';
import ConsentChallenge from '../databases/models/ConsentChallenge.js';
import Conversation from '../databases/models/Conversation.js';
import Message from '../databases/models/Message.js';
import RefreshSession from '../databases/models/RefreshSession.js';
import User from '../databases/models/User.js';
import UserAchievement from '../databases/models/UserAchievement.js';
import { hashPassword } from './authService.js';
import { localStorageAdapter } from './storage/localStorageAdapter.js';

/**
 * Solo las cuentas sin funciones institucionales pueden autodestruirse. Los
 * registros de conservación, auditoría y consentimiento tienen requisitos de
 * conservación propios y deben gestionarse con un administrador.
 */
const SELF_DELETABLE_ROLES = new Set(['user']);

async function removeStoredImage(folder, filename) {
  if (!filename) {
    return;
  }

  try {
    await localStorageAdapter.removeByFilename(folder, filename);
  } catch (error) {
    console.error(
      `[FalconSync] No se pudo borrar ${folder}/${filename} al eliminar la cuenta:`,
      error.message,
    );
    throw new HttpError(
      500,
      'ACCOUNT_DELETION_FAILED',
      'No se pudieron eliminar todas las imágenes de la cuenta. Inténtalo de nuevo.',
    );
  }
}

/**
 * Elimina el contenido personal y convierte la cuenta en un tombstone sin
 * datos identificatorios. Los ConsentRecord y ConsentEvidence se conservan
 * porque son la prueba de la aceptación y tienen retención legal propia.
 */
export async function deleteOwnAccount(user) {
  if (!SELF_DELETABLE_ROLES.has(user.role)) {
    throw new HttpError(
      403,
      'ACCOUNT_DELETION_NOT_ALLOWED',
      'Las cuentas con funciones administrativas o institucionales deben ser gestionadas por un administrador.',
    );
  }

  const userId = user._id;
  const [checkIns, conversationIds] = await Promise.all([
    CheckIn.find({ user: userId }).select('photo.filename').lean(),
    Conversation.find({ userId }).distinct('_id'),
  ]);

  // Primero los archivos: si el almacenamiento falla, la cuenta aún conserva
  // sus datos y la persona puede reintentar sin quedar en un estado parcial.
  await removeStoredImage('avatars', user.avatarFilename);

  for (const checkIn of checkIns) {
    await removeStoredImage('check-ins', checkIn.photo?.filename);
  }

  await Promise.all([
    CheckIn.deleteMany({ user: userId }),
    UserAchievement.deleteMany({ user: userId }),
    ChannelLink.deleteMany({ user: userId }),
    ChannelLinkCode.deleteMany({ user: userId }),
    RefreshSession.deleteMany({ user: userId }),
    ConsentChallenge.deleteMany({ user: userId }),
  ]);

  if (conversationIds.length > 0) {
    await Message.deleteMany({ conversationId: { $in: conversationIds } });
    await Conversation.deleteMany({ _id: { $in: conversationIds } });
  }

  const deletedAt = new Date();
  const suffix = `${userId.toString().slice(-12)}${crypto
    .randomBytes(2)
    .toString('hex')}`;
  const randomPasswordHash = await hashPassword(
    crypto.randomBytes(32).toString('hex'),
  );

  await User.updateOne(
    { _id: userId },
    {
      $set: {
        name: 'Cuenta eliminada',
        surname: '',
        username: `deleted-${suffix}`,
        bio: '',
        email: `deleted+${userId}@falconsync.invalid`,
        emailVerifiedAt: null,
        emailVerificationSentAt: null,
        pendingEmail: null,
        avatarFilename: null,
        avatarMimeType: null,
        avatarSize: null,
        avatarUpdatedAt: null,
        accountStatus: 'deleted',
        legalConsentAt: null,
        passwordHash: randomPasswordHash,
        isActive: false,
        mustChangePassword: false,
        tokenVersion: (user.tokenVersion ?? 0) + 1,
        lastLoginAt: null,
        deletedAt,
      },
      $unset: {
        legalConsentProfile: 1,
      },
    },
    { runValidators: true },
  );

  return {
    deletedAt,
    removedCheckIns: checkIns.length,
    removedConversations: conversationIds.length,
  };
}
