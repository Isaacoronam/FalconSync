import mongoose from 'mongoose';

export const NOTIFICATION_TYPES = [
  'report.created',
  'report.state_changed',
  'inspection.updated',
  'content.submitted',
  'content.reviewed',
  'historical_report.created',
  'historical_report.reviewed',
  'historical_report.resolved',
];

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    // Clave determinista por evento y usuario: evita duplicados si el canal
    // reintenta la misma operación.
    eventId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
      unique: true,
    },
    type: {
      type: String,
      enum: NOTIFICATION_TYPES,
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    body: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    link: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    readAt: {
      type: Date,
      default: null,
      index: true,
    },
  },
  { timestamps: true, versionKey: false },
);

notificationSchema.index({ userId: 1, createdAt: -1, _id: -1 });
notificationSchema.index({ userId: 1, readAt: 1 });

notificationSchema.set('toJSON', {
  transform: (_document, returned) => {
    returned.id = returned._id.toString();
    delete returned._id;
    delete returned.__v;
    return returned;
  },
});

const Notification = mongoose.model('Notification', notificationSchema);

export default Notification;
