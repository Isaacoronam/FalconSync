import mongoose from 'mongoose';

/**
 * Ancla diaria de los consentimientos. El root de Merkle resume todos los
 * registros del día y el HMAC encadena el ancla con la anterior. Si alguien
 * altera un registro, la verificación del ancla deja de coincidir.
 */
const consentAnchorSchema = new mongoose.Schema(
  {
    dayKey: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'El día del ancla no es válido'],
      unique: true,
    },
    from: {
      type: Date,
      required: true,
    },
    to: {
      type: Date,
      required: true,
    },
    recordCount: {
      type: Number,
      required: true,
      min: 1,
    },
    merkleRoot: {
      type: String,
      required: true,
      match: [/^[a-f0-9]{64}$/, 'El root de Merkle no es válido'],
    },
    previousAnchor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ConsentAnchor',
      default: null,
    },
    previousAnchorHash: {
      type: String,
      default: null,
      match: [/^[a-f0-9]{64}$/, 'El hash del ancla anterior no es válido'],
    },
    hmac: {
      type: String,
      required: true,
      match: [/^[a-f0-9]{64}$/, 'El HMAC del ancla no es válido'],
    },
    algorithm: {
      type: String,
      default: 'sha256-merkle+hmac-sha256',
      immutable: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      immutable: true,
    },
  },
  {
    versionKey: false,
  },
);

consentAnchorSchema.index({ createdAt: -1 });

consentAnchorSchema.set('toJSON', {
  transform: (_document, returned) => {
    returned.id = returned._id.toString();
    delete returned._id;
    return returned;
  },
});

const ConsentAnchor = mongoose.model('ConsentAnchor', consentAnchorSchema);

export default ConsentAnchor;
