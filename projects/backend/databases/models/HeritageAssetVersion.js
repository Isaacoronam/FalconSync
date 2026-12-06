import mongoose from 'mongoose';

const heritageAssetVersionSchema = new mongoose.Schema(
  {
    assetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'HeritageAsset',
      required: true,
      index: true,
    },
    version: {
      type: Number,
      required: true,
      min: 1,
    },
    // Fotografía completa del activo después de aplicar el cambio. No incluye
    // `notes` porque el modelo base lo excluye por defecto.
    snapshot: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    changedFields: {
      type: [String],
      default: [],
    },
    reason: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 500,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    actorEmail: {
      type: String,
      required: true,
      trim: true,
      maxlength: 254,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  },
);

heritageAssetVersionSchema.index({ assetId: 1, version: 1 }, { unique: true });
heritageAssetVersionSchema.index({ assetId: 1, createdAt: -1 });

heritageAssetVersionSchema.set('toJSON', {
  transform: (_document, returned) => {
    returned.id = returned._id.toString();
    delete returned._id;
    delete returned.__v;
    return returned;
  },
});

const HeritageAssetVersion = mongoose.model(
  'HeritageAssetVersion',
  heritageAssetVersionSchema,
);

export default HeritageAssetVersion;
