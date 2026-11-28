import mongoose from 'mongoose';

export const USER_ROLES = [
  'user',
  'moderator',
  'historian',
  'inspector',
  'admin',
];

// `moderator` se conserva solo durante la migración expand-contract.
// No se permite asignarlo desde la administración.
export const ASSIGNABLE_USER_ROLES = [
  'user',
  'historian',
  'inspector',
  'admin',
];

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'El nombre es obligatorio'],
      trim: true,
      minlength: [2, 'El nombre debe tener al menos 2 caracteres'],
      maxlength: [80, 'El nombre no puede superar 80 caracteres'],
    },
    surname: {
      type: String,
      trim: true,
      default: '',
      maxlength: [16, 'El apellido no puede superar 16 caracteres'],
    },
    username: {
      type: String,
      trim: true,
      lowercase: true,
      unique: true,
      sparse: true,
      minlength: [3, 'El nombre de usuario debe tener al menos 3 caracteres'],
      maxlength: [30, 'El nombre de usuario no puede superar 30 caracteres'],
      match: [
        /^[a-z0-9](?:[a-z0-9._-]{1,28}[a-z0-9])$/,
        'El nombre de usuario solo admite minúsculas, números, puntos, guiones y guiones bajos',
      ],
    },
    bio: {
      type: String,
      trim: true,
      maxlength: [280, 'La biografía no puede superar 280 caracteres'],
      default: '',
    },
    avatarFilename: {
      type: String,
      select: false,
    },
    avatarMimeType: {
      type: String,
      select: false,
    },
    avatarSize: {
      type: Number,
      min: 0,
      select: false,
    },
    avatarUpdatedAt: {
      type: Date,
      select: false,
    },
    email: {
      type: String,
      required: [true, 'El correo es obligatorio'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [254, 'El correo no puede superar 254 caracteres'],
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        'El correo electrónico no tiene un formato válido',
      ],
    },
    emailVerifiedAt: {
      type: Date,
    },
    emailVerificationSentAt: {
      type: Date,
      select: false,
    },
    pendingEmail: {
      type: String,
      lowercase: true,
      trim: true,
      maxlength: [254, 'El correo no puede superar 254 caracteres'],
      select: false,
    },
    accountStatus: {
      type: String,
      enum: {
        values: [
          'pending_email',
          'pending_consent',
          'active',
          'legacy_pending_consent',
          'deleted',
        ],
        message: 'El estado de la cuenta no es válido',
      },
      index: true,
    },
    legalConsentAt: {
      type: Date,
    },
    legalConsentProfile: {
      type: String,
      match: [/^[a-f0-9]{64}$/, 'El perfil de consentimiento no es válido'],
      select: false,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: {
        values: USER_ROLES,
        message: 'Rol no válido',
      },
      default: 'user',
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    mustChangePassword: {
      type: Boolean,
      default: false,
    },
    tokenVersion: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastLoginAt: {
      type: Date,
    },
    deletedAt: {
      type: Date,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

userSchema.set('toJSON', {
  transform: (_document, returned) => {
    returned.id = returned._id.toString();
    delete returned._id;
    delete returned.passwordHash;
    delete returned.tokenVersion;
    delete returned.pendingEmail;
    delete returned.emailVerificationSentAt;
    delete returned.legalConsentProfile;
    return returned;
  },
});

userSchema.index({ accountStatus: 1, createdAt: 1 });

const User = mongoose.model('User', userSchema);

export default User;
