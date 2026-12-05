import mongoose from 'mongoose';

export const CONSENT_CHALLENGE_PURPOSES = [
  'email_verification',
  'consent',
];

/**
 * Token de un solo uso. En la base solo se guarda su SHA-256. El token en
 * claro viaja en el enlace de verificación o en la respuesta de login y nunca
 * se registra en logs.
 */
const consentChallengeSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    purpose: {
      type: String,
      required: true,
      enum: {
        values: CONSENT_CHALLENGE_PURPOSES,
        message: 'El propósito del token no es válido',
      },
      index: true,
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      match: [/^[a-f0-9]{64}$/, 'El hash del token no es válido'],
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    usedAt: {
      type: Date,
      default: null,
      index: true,
    },
    requestIp: {
      type: String,
      trim: true,
      maxlength: 90,
      default: '',
    },
    userAgent: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  },
);

consentChallengeSchema.index({ user: 1, purpose: 1, usedAt: 1 });

consentChallengeSchema.set('toJSON', {
  transform: (_document, returned) => {
    returned.id = returned._id.toString();
    delete returned._id;
    delete returned.tokenHash;
    return returned;
  },
});

const ConsentChallenge = mongoose.model(
  'ConsentChallenge',
  consentChallengeSchema,
);

export default ConsentChallenge;
