import mongoose from "mongoose";
import { CLAIM_TYPES, CITATION_KINDS } from "./ragContract.js";

const citationSchema = new mongoose.Schema(
  {
    documentId: { type: String, required: true },
    chunkId: { type: String, required: true },
    sourceId: { type: String, required: true },
    title: { type: String, required: true, maxlength: 240 },
    institution: { type: String, required: true, maxlength: 160 },
    kind: { type: String, enum: CITATION_KINDS, required: true },
    page: { type: String, default: null },
    section: { type: String, default: null },
    quote: { type: String, required: true, maxlength: 2000 },
    claimType: { type: String, enum: CLAIM_TYPES, default: null },
    factKey: { type: String, default: null },
    factValue: { type: String, default: null },
    contradictionGroup: { type: String, default: null },
    validAsOf: { type: Date, default: null },
    sourceLevel: {
      type: String,
      enum: ["A", "B", "C", "D", "E"],
      required: true,
    },
    sourceLabel: { type: String, required: true, maxlength: 40 },
    url: { type: String, default: null, maxlength: 1000 },
    verifiedAt: { type: Date, default: null },
  },
  { _id: false },
);

const turnSchema = new mongoose.Schema(
  {
    turnId: { type: String, required: true },
    question: { type: String, required: true, maxlength: 2000 },
    answer: { type: String, required: true, maxlength: 10000 },
    citations: { type: [citationSchema], default: [] },
    createdAt: { type: Date, required: true, default: Date.now },
  },
  { _id: false },
);

const touristConversationSchema = new mongoose.Schema(
  {
    sessionId: { type: String, required: true, unique: true, index: true },
    channel: { type: String, enum: ["web", "telegram"], required: true },
    channelKeyHash: { type: String, default: null, select: false },
    turns: { type: [turnSchema], default: [] },
    pendingSourceTurnIds: { type: [String], default: [] },
    corpusVersion: { type: String, required: true, maxlength: 40 },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, versionKey: false },
);

touristConversationSchema.index(
  { channelKeyHash: 1 },
  {
    unique: true,
    partialFilterExpression: { channelKeyHash: { $type: "string" } },
  },
);
touristConversationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const TouristConversation = mongoose.model(
  "TouristConversation",
  touristConversationSchema,
);

export default TouristConversation;
