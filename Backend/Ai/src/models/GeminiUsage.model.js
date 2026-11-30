import mongoose from "mongoose";

const GeminiUsageSchema = new mongoose.Schema(
  {
    feature: {
      type: String,
      enum: [
        "resume_analysis",
        "interview_report",
        "project_analysis",
        "resume_generation",
        "company_research",
        "role_research",
        "other",
      ],
      required: true,
    },
    model: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ["success", "failed"],
      required: true,
    },
    inputTokens: {
      type: Number,
      default: 0,
    },
    outputTokens: {
      type: Number,
      default: 0,
    },
    totalTokens: {
      type: Number,
      default: 0,
    },
    durationMs: {
      type: Number,
      required: true,
    },
    providerAttempts: {
      type: Number,
      default: 0,
    },
    errorType: String,
    errorMessage: String,
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { versionKey: false },
);

const GeminiUsageModel = mongoose.model(
  "GeminiUsage",
  GeminiUsageSchema,
  "geminiusages_test",
);

export default GeminiUsageModel;