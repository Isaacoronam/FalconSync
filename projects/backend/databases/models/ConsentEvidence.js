import mongoose from 'mongoose';

/**
 * Evidencia de red separada del ConsentRecord. La IP completa queda fuera de
 * las consultas habituales (`select: false`) y solo se usa para atender una
 * reclamación o un requerimiento de autoridad. Se conserva junto con el resto
 * de la evidencia de consentimiento y se elimina con el procedimiento de
 * purga documentado.
 */
const consentEvidenceSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    ip: {
      type: String,
      trim: true,
      maxlength: 90,
      select: false,
    },
    ipHash: {
      type: String,
      required: true,
      match: [/^[a-f0-9]{64}$/, 'El hash de la IP no es válido'],
      index: true,
    },
    userAgent: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    acceptLanguage: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
    origin: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    requestedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    retentionExpiresAt: {
      type: Date,
      required: true,
      index: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  },
);

consentEvidenceSchema.index({ user: 1, requestedAt: -1 });

consentEvidenceSchema.set('toJSON', {
  transform: (_document, returned) => {
    returned.id = returned._id.toString();
    delete returned._id;
    delete returned.ip;
    return returned;
  },
});

const ConsentEvidence = mongoose.model('ConsentEvidence', consentEvidenceSchema);

export default ConsentEvidence;
