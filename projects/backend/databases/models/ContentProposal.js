import mongoose from 'mongoose';

export const CONTENT_PROPOSAL_STATUSES = [
  'draft',
  'submitted',
  'approved',
  'rejected',
];

const contentProposalSchema = new mongoose.Schema(
  {
    locationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Location',
      required: true,
      index: true,
    },
    historicalReportId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'HistoricalReport',
      default: null,
      index: true,
    },
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: {
        values: CONTENT_PROPOSAL_STATUSES,
        message: 'Estado de propuesta editorial no válido',
      },
      default: 'draft',
      index: true,
    },
    version: {
      type: Number,
      default: 0,
      min: 0,
    },
    // Fotografía de la ficha al crear la propuesta. Permite detectar si la
    // ficha cambió mientras la propuesta estaba en revisión y calcular el diff.
    baseSnapshot: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    // Campos editoriales propuestos. Se validan y normalizan en el servicio.
    proposed: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    changeSummary: {
      type: String,
      trim: true,
      maxlength: [500, 'El resumen del cambio no puede superar 500 caracteres'],
      default: '',
    },
    reviewComment: {
      type: String,
      trim: true,
      maxlength: [1000, 'El comentario de revisión no puede superar 1000 caracteres'],
      default: '',
    },
    reviewerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    appliedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

contentProposalSchema.index({ status: 1, updatedAt: -1 });
contentProposalSchema.index({ authorId: 1, updatedAt: -1 });
contentProposalSchema.index({ locationId: 1, status: 1, updatedAt: -1 });

contentProposalSchema.set('toJSON', {
  transform: (_document, returned) => {
    returned.id = returned._id.toString();
    delete returned._id;
    delete returned.__v;
    return returned;
  },
});

const ContentProposal = mongoose.model('ContentProposal', contentProposalSchema);

export default ContentProposal;
