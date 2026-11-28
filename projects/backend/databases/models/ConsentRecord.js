import mongoose from 'mongoose';

export const CONSENT_METHODS = [
  'registration',
  'reconsent',
  'login_reconsent',
  'migration',
];

/**
 * Registro append-only de una aceptación. Guarda una copia del documento
 * (título, versión, hash y fecha de vigencia) para que la prueba no dependa de
 * que el documento siga publicado. No se exponen endpoints para modificarlo o
 * borrarlo.
 */
const consentRecordSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    document: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'LegalDocument',
      required: true,
      index: true,
    },
    documentSlug: {
      type: String,
      required: true,
      index: true,
    },
    documentTitle: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    documentVersion: {
      type: String,
      required: true,
      match: [/^\d+\.\d+\.\d+$/, 'La versión del documento no es válida'],
    },
    contentHash: {
      type: String,
      required: true,
      match: [/^[a-f0-9]{64}$/, 'El hash del documento no es válido'],
    },
    effectiveAt: {
      type: Date,
      required: true,
    },
    subjectEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    subjectEmailVerified: {
      type: Boolean,
      required: true,
      validate: {
        validator: (value) => value === true,
        message: 'El correo debe estar verificado antes de registrar el consentimiento',
      },
    },
    emailVerifiedAt: {
      type: Date,
      required: true,
    },
    accepted: {
      type: Boolean,
      required: true,
      validate: {
        validator: (value) => value === true,
        message: 'Solo se registran aceptaciones expresas',
      },
    },
    acceptedAt: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
    method: {
      type: String,
      required: true,
      enum: {
        values: CONSENT_METHODS,
        message: 'El método de consentimiento no es válido',
      },
    },
    evidence: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ConsentEvidence',
      required: true,
      index: true,
    },
    challenge: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ConsentChallenge',
      default: null,
    },
    ipHash: {
      type: String,
      required: true,
      match: [/^[a-f0-9]{64}$/, 'El hash de la IP no es válido'],
    },
    userAgent: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    anchor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ConsentAnchor',
      default: null,
      index: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  },
);

consentRecordSchema.index(
  { user: 1, documentSlug: 1, documentVersion: 1 },
  { unique: true },
);
consentRecordSchema.index({ acceptedAt: -1, user: 1 });

consentRecordSchema.pre('save', function preventConsentEdit() {
  if (!this.isNew) {
    throw new Error(
      '[FalconSync] Los registros de consentimiento son append-only: no se editan.',
    );
  }
});

consentRecordSchema.set('toJSON', {
  transform: (_document, returned) => {
    returned.id = returned._id.toString();
    delete returned._id;
    return returned;
  },
});

const ConsentRecord = mongoose.model('ConsentRecord', consentRecordSchema);

export default ConsentRecord;
