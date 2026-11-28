import mongoose from 'mongoose';

export const LEGAL_SLUGS = [
  'aviso-legal',
  'terminos',
  'privacidad',
  'cookies',
  'reembolsos',
];

export const LEGAL_SLUGS_REQUIRING_CONSENT = ['terminos', 'privacidad'];

const sectionSchema = new mongoose.Schema(
  {
    heading: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    paragraphs: {
      type: [String],
      default: [],
    },
    items: {
      type: [String],
      default: [],
    },
  },
  { _id: false },
);

/**
 * Documento legal inmutable por versión. Una versión publicada nunca se
 * edita: cualquier cambio de texto exige una versión nueva y un nuevo
 * consentimiento. El hash permite demostrar qué texto aceptó cada persona.
 */
const legalDocumentSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      enum: {
        values: LEGAL_SLUGS,
        message: 'El identificador del documento legal no es válido',
      },
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 600,
    },
    version: {
      type: String,
      required: true,
      match: [/^\d+\.\d+\.\d+$/, 'La versión debe tener el formato X.Y.Z'],
    },
    effectiveAt: {
      type: Date,
      required: true,
    },
    contentHash: {
      type: String,
      required: true,
      match: [/^[a-f0-9]{64}$/, 'El hash del documento no es válido'],
    },
    sections: {
      type: [sectionSchema],
      validate: {
        validator: (sections) => Array.isArray(sections) && sections.length > 0,
        message: 'El documento legal debe tener al menos una sección',
      },
    },
    status: {
      type: String,
      enum: ['published', 'archived'],
      default: 'published',
      index: true,
    },
    publishedAt: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

legalDocumentSchema.index({ slug: 1, version: 1 }, { unique: true });
legalDocumentSchema.index({ slug: 1, status: 1 });

const IMMUTABLE_CONTENT_FIELDS = [
  'slug',
  'title',
  'summary',
  'version',
  'effectiveAt',
  'contentHash',
  'sections',
  'publishedAt',
];

legalDocumentSchema.pre('save', function preventContentEdit() {
  if (this.isNew) {
    return;
  }

  const changed = IMMUTABLE_CONTENT_FIELDS.filter((field) =>
    this.isModified(field),
  );

  if (changed.length > 0) {
    throw new Error(
      `[FalconSync] El documento legal ${this.slug}@${this.version} es inmutable. Crea una versión nueva.`,
    );
  }
});

legalDocumentSchema.set('toJSON', {
  transform: (_document, returned) => {
    returned.id = returned._id.toString();
    delete returned._id;
    return returned;
  },
});

const LegalDocument = mongoose.model('LegalDocument', legalDocumentSchema);

export default LegalDocument;
