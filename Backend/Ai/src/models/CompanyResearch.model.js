
import mongoose from "mongoose";

const CompanyResearchSchema = new mongoose.Schema(
  {
    companyName: {
      type: String,
      required: true,
      trim: true
    },

    normalizedCompanyName: {
      type: String,
      required: true,
      unique: true,
      index: true
    },

    companyOverview: {
      type: String,
      default: ""
    },

    industry: {
      type: String,
      default: ""
    },

    productsAndServices: {
      type: [String],
      default: []
    },

    companyValues: {
      type: [String],
      default: []
    },

    sources: {
      type: [
        {
          title: String,
          url: String,
          sourceType: String,
          confidence: {
            type: String,
            enum: ["high", "medium", "low"]
          }
        }
      ],
      default: []
    },

    status: {
      type: String,
      enum: ["processing", "completed", "failed"],
      default: "processing"
    },

    lockToken: {
      type: String,
      default: null
    },

    lockExpiresAt: {
      type: Date,
      default: null
    },

    lastError: {
      type: String,
      default: null
    },

    analyzedAt: {
      type: Date
    },

    expiresAt: {
      type: Date
    }
  },
  { timestamps: true }
);

const CompanyResearchModel = mongoose.model(
  "CompanyResearch",
  CompanyResearchSchema
);

export default CompanyResearchModel;
