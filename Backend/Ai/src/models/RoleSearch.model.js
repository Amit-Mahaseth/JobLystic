
import mongoose from "mongoose";

const RoleResearchSchema = new mongoose.Schema(
  {
    companyResearch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CompanyResearch",
      required: true
    },

    normalizedRole: {
      type: String,
      required: true,
      trim: true
    },

    targetRole: {
      title: {
        type: String,
        default: ""
      },
      responsibilities: {
        type: [String],
        default: []
      },
      requiredQualifications: {
        type: [String],
        default: []
      },
      preferredQualifications: {
        type: [String],
        default: []
      },
      eligibilityCriteria: {
        type: [String],
        default: []
      }
    },

    technicalRequirements: {
      programmingLanguages: {
        type: [String],
        default: []
      },
      frameworks: {
        type: [String],
        default: []
      },
      databases: {
        type: [String],
        default: []
      },
      tools: {
        type: [String],
        default: []
      },
      cloudPlatforms: {
        type: [String],
        default: []
      },
      otherSkills: {
        type: [String],
        default: []
      }
    },

    softSkills: {
      type: [String],
      default: []
    },

    resumeKeywords: {
      type: [String],
      default: []
    },

    interviewExpectations: {
      rounds: {
        type: [String],
        default: []
      },
      technicalTopics: {
        type: [String],
        default: []
      }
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

    jobDescriptionHash: {
      type: String,
      required: true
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

    analyzedAt: Date,

    expiresAt: Date
  },
  { timestamps: true }
);

RoleResearchSchema.index(
  {
    companyResearch: 1,
    normalizedRole: 1,
    jobDescriptionHash: 1
  },
  { unique: true }
);

const RoleResearchModel = mongoose.model(
  "RoleResearch",
  RoleResearchSchema
);

export default RoleResearchModel;
