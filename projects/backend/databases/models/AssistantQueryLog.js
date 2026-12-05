import mongoose from 'mongoose';

const assistantQueryLogSchema = new mongoose.Schema(
  {
    requestId: { type: String, required: true, maxlength: 128, index: true },
    scope: {
      type: String,
      enum: ['tourist', 'technical'],
      required: true,
      index: true,
    },
    channel: {
      type: String,
      enum: ['web', 'telegram'],
      required: true,
    },
    answerType: { type: String, default: null },
    abstained: { type: Boolean, default: false },
    abstentionReason: { type: String, default: null },
    citations: { type: Number, min: 0, default: 0 },
    sources: { type: Number, min: 0, default: 0 },
    poiSlug: { type: String, default: null, maxlength: 140 },
    latencyMs: { type: Number, min: 0, default: 0 },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    ipHash: { type: String, default: null, maxlength: 64 },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  },
);

assistantQueryLogSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: 90 * 24 * 60 * 60 },
);

const AssistantQueryLog = mongoose.model(
  'AssistantQueryLog',
  assistantQueryLogSchema,
);

export default AssistantQueryLog;
