import mongoose from 'mongoose';

export const HISTORICAL_REPORT_CATEGORIES = [
  'missing_source',
  'date',
  'attribution',
  'rights',
  'classification',
  'other',
];

export const HISTORICAL_REPORT_PRIORITIES = ['low', 'normal', 'high'];

export const HISTORICAL_REPORT_STATUSES = [
  'open',
  'accepted',
  'rejected',
  'resolved',
];

const sourceRefSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    url: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    author: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    publisher: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
  },
  { _id: false },
);

const historicalReportSchema = new mongoose.Schema(
  {
    locationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Location',
      required: true,
      index: true,
    },
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    category: {
      type: String,
      required: true,
      enum: {
        values: HISTORICAL_REPORT_CATEGORIES,
        message: 'Categoría de reporte histórico-documental no válida',
      },
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 120,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 20,
      maxlength: 2000,
    },
    priority: {
      type: String,
      enum: {
        values: HISTORICAL_REPORT_PRIORITIES,
        message: 'Prioridad del reporte no válida',
      },
      default: 'normal',
      index: true,
    },
    sourceRefs: {
      type: [sourceRefSchema],
      default: [],
      validate: {
        validator: (value) => Array.isArray(value) && value.length <= 5,
        message: 'El reporte admite hasta 5 fuentes de respaldo',
      },
    },
    status: {
      type: String,
      enum: {
        values: HISTORICAL_REPORT_STATUSES,
        message: 'Estado del reporte histórico-documental no válido',
      },
      default: 'open',
      index: true,
    },
    version: {
      type: Number,
      default: 0,
      min: 0,
    },
    reviewerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    reviewComment: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    contentProposalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ContentProposal',
      default: null,
      index: true,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

historicalReportSchema.index({ status: 1, createdAt: -1 });
historicalReportSchema.index({ authorId: 1, createdAt: -1 });
historicalReportSchema.index({ locationId: 1, status: 1, createdAt: -1 });
historicalReportSchema.index({ reviewerId: 1, updatedAt: -1 });

historicalReportSchema.set('toJSON', {
  transform: (_document, returned) => {
    returned.id = returned._id.toString();
    delete returned._id;
    delete returned.__v;
    return returned;
  },
});

const HistoricalReport = mongoose.model(
  'HistoricalReport',
  historicalReportSchema,
);

export default HistoricalReport;
