import mongoose from 'mongoose';

export const LOCATION_CATEGORIES = [
  'architecture',
  'monument',
  'nature',
  'religious',
  'urban',
  'museum',
  'viewpoint',
  'commerce',
  'service',
];

export const LOCATION_CIRCUITS = [
  'casco-historico',
  'museos',
  'naturaleza-miradores',
  'espacios-urbanos',
  'la-vela',
  'comercio-servicios',
];

export const LOCATION_TAGS = [
  'colonial',
  'unesco',
  'gastronomy',
  'theater',
  'sports',
  'promenade',
  'market',
  'crafts',
  'family',
  'photogenic',
  'free-entry',
  'guided-tour',
];

export const LOCATION_VERIFICATION_LEVELS = [
  'unverified',
  'single-source',
  'verified',
];

export const CONSERVATION_STATUSES = ['good', 'fair', 'poor', 'unknown'];

export const PATRIMONIAL_STATUSES = [
  'unesco_fuera_verificado',
  'unesco_entorno_pendiente',
  'nacional_verificado',
  'natural_protegido',
  'turistico_no_patrimonial',
  'sin_clasificar',
];

export const LOCATION_STATUSES = ['draft', 'published', 'archived'];

function validateUniqueValues(value) {
  return !Array.isArray(value) || new Set(value).size === value.length;
}

function validateCoordinates(value) {
  if (!Array.isArray(value) || value.length !== 2) {
    return false;
  }

  const [longitude, latitude] = value;

  return (
    Number.isFinite(longitude) &&
    Number.isFinite(latitude) &&
    longitude >= -180 &&
    longitude <= 180 &&
    latitude >= -90 &&
    latitude <= 90
  );
}

const imageCreditSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: true,
      trim: true,
    },
    author: {
      type: String,
      trim: true,
    },
    license: {
      type: String,
      trim: true,
    },
    licenseUrl: {
      type: String,
      trim: true,
    },
    sourceUrl: {
      type: String,
      trim: true,
    },
  },
  { _id: false },
);

const contentCitationSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'El título de la cita es obligatorio'],
      trim: true,
      maxlength: [240, 'El título de la cita no puede superar 240 caracteres'],
    },
    publisher: {
      type: String,
      trim: true,
      maxlength: [160, 'El editor de la cita no puede superar 160 caracteres'],
    },
    author: {
      type: String,
      trim: true,
      maxlength: [160, 'El autor de la cita no puede superar 160 caracteres'],
    },
    url: {
      type: String,
      required: [true, 'La URL de la cita es obligatoria'],
      trim: true,
      maxlength: [500, 'La URL de la cita no puede superar 500 caracteres'],
      match: [/^https?:\/\/[^\s]+$/i, 'La URL de la cita debe ser http(s)'],
    },
    publishedAt: {
      type: Date,
      default: null,
    },
    accessedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false },
);

const locationSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'El título es obligatorio'],
      trim: true,
      maxlength: [120, 'El título no puede superar 120 caracteres'],
    },
    slug: {
      type: String,
      required: [true, 'El slug es obligatorio'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        'El slug solo admite minúsculas, números y guiones',
      ],
    },
    category: {
      type: String,
      required: [true, 'La categoría es obligatoria'],
      enum: {
        values: LOCATION_CATEGORIES,
        message: 'Categoría no válida',
      },
      index: true,
    },
    description: {
      type: String,
      required: [true, 'La descripción es obligatoria'],
      trim: true,
      maxlength: [5000, 'La descripción no puede superar 5000 caracteres'],
    },
    address: {
      type: String,
      trim: true,
      maxlength: [240, 'La dirección no puede superar 240 caracteres'],
    },
    circuits: {
      type: [
        {
          type: String,
          enum: {
            values: LOCATION_CIRCUITS,
            message: 'Circuito no válido',
          },
        },
      ],
      default: [],
      validate: {
        validator: validateUniqueValues,
        message: 'Los circuitos no pueden repetirse',
      },
      index: true,
    },
    tags: {
      type: [
        {
          type: String,
          enum: {
            values: LOCATION_TAGS,
            message: 'Etiqueta no válida',
          },
        },
      ],
      default: [],
      validate: {
        validator: validateUniqueValues,
        message: 'Las etiquetas no pueden repetirse',
      },
      index: true,
    },
    historicalPeriod: {
      type: String,
      trim: true,
      maxlength: 120,
    },
    historicalStory: {
      type: String,
      trim: true,
      maxlength: [10000, 'La historia no puede superar 10000 caracteres'],
    },
    whatIs: {
      type: String,
      trim: true,
      maxlength: [5000, 'La sección «Qué es» no puede superar 5000 caracteres'],
    },
    contentReviewedAt: {
      type: Date,
      default: null,
    },
    interestingFacts: {
      type: [
        {
          type: String,
          trim: true,
          maxlength: [280, 'Cada dato de interés no puede superar 280 caracteres'],
        },
      ],
      default: [],
      validate: {
        validator: (value) => value.length <= 8,
        message: 'No se pueden registrar más de 8 datos de interés',
      },
    },
    visitorInfo: {
      type: String,
      trim: true,
      maxlength: [2000, 'La información para visitantes no puede superar 2000 caracteres'],
    },
    contentSources: {
      type: [
        {
          type: String,
          trim: true,
          maxlength: 500,
          match: [/^https?:\/\/[^\s]+$/i, 'Cada fuente debe ser una URL http(s)'],
        },
      ],
      default: [],
      validate: {
        validator: (value) => value.length <= 10,
        message: 'No se pueden registrar más de 10 fuentes complementarias',
      },
    },
    contentCitations: {
      type: [contentCitationSchema],
      default: [],
      validate: {
        validator: (value) =>
          value.length <= 10 &&
          new Set(value.map((citation) => citation.url)).size === value.length,
        message:
          'No se pueden registrar más de 10 citas ni repetir la misma URL',
      },
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
        required: true,
      },
      coordinates: {
        type: [Number],
        required: [true, 'Las coordenadas son obligatorias'],
        validate: {
          validator: validateCoordinates,
          message:
            'Las coordenadas deben ser [longitud, latitud] dentro de rangos válidos',
        },
      },
    },
    images: {
      type: [String],
      default: [],
    },
    imageCredits: {
      type: [imageCreditSchema],
      default: [],
    },
    audioGuideUrl: {
      type: String,
      trim: true,
    },
    conservationStatus: {
      type: String,
      enum: {
        values: CONSERVATION_STATUSES,
        message: 'Estado de conservación no válido',
      },
      default: 'unknown',
    },
    patrimonialStatus: {
      type: String,
      enum: {
        values: PATRIMONIAL_STATUSES,
        message: 'Clasificación patrimonial no válida',
      },
      default: 'sin_clasificar',
      index: true,
    },
    conservationVerifiedAt: {
      type: Date,
      default: null,
    },
    lastInspectionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Inspection',
      default: null,
    },
    sourceUrl: {
      type: String,
      trim: true,
    },
    coordinateSource: {
      type: String,
      trim: true,
      maxlength: [500, 'La fuente de coordenadas no puede superar 500 caracteres'],
    },
    coordinateVerifiedAt: {
      type: Date,
      default: null,
    },
    verificationLevel: {
      type: String,
      enum: {
        values: LOCATION_VERIFICATION_LEVELS,
        message: 'Nivel de verificación no válido',
      },
      default: 'unverified',
      index: true,
    },
    isProvisional: {
      type: Boolean,
      default: false,
    },
    isCatalogVisible: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: {
        values: LOCATION_STATUSES,
        message: 'Estado de publicación no válido',
      },
      default: 'draft',
      index: true,
    },
    checkInTokenHash: {
      type: String,
      default: null,
      select: false,
    },
    checkInTokenVersion: {
      type: Number,
      default: 0,
      min: 0,
    },
    checkInTokenRotatedAt: {
      type: Date,
      default: null,
    },
    checkInRadiusMeters: {
      type: Number,
      default: 50,
      min: [10, 'El radio de check-in debe ser al menos 10 metros'],
      max: [500, 'El radio de check-in no puede superar 500 metros'],
    },
    deletedAt: {
      type: Date,
      default: null,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    deletedBy: {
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

locationSchema.index({ location: '2dsphere' });
locationSchema.index({ category: 1, title: 1 });
locationSchema.index({ status: 1, deletedAt: 1, title: 1 });
locationSchema.index({ circuits: 1, status: 1, title: 1 });
locationSchema.index({ tags: 1, status: 1, title: 1 });

locationSchema.pre('validate', function ensurePublishable() {
  if (this.status === 'published') {
    if (this.isProvisional) {
      this.invalidate(
        'status',
        'Un punto de interés provisional no puede publicarse',
      );
    }

    if (!this.coordinateVerifiedAt) {
      this.invalidate(
        'coordinateVerifiedAt',
        'La fecha de verificación de coordenadas es obligatoria para publicar',
      );
    }
  }
});

locationSchema.set('toJSON', {
  transform: (_document, returned) => {
    returned.id = returned._id.toString();
    returned.checkInTokenConfigured =
      Boolean(returned.checkInTokenHash) ||
      (returned.checkInTokenVersion ?? 0) > 0;
    delete returned._id;
    delete returned.checkInTokenHash;
    delete returned.createdBy;
    delete returned.updatedBy;
    delete returned.deletedBy;
    return returned;
  },
});

const Location = mongoose.model('Location', locationSchema);

export default Location;
