import { getGeminiErrorResponse } from "./GeminiError.Handler.js";
import { getCompanyResearchErrorResponse } from "./CompanyResearchError.Handler.js";
import { getResumePdfErrorResponse } from "./ResumePdfError.Handler.js";
import { getMongoErrorResponse } from "./MongoError.Handler.js";

export function getResumeGenerationErrorResponse(error) {
  return (
    getGeminiErrorResponse(error) ||
    getCompanyResearchErrorResponse(error) ||
    getResumePdfErrorResponse(error) ||
    getMongoErrorResponse(error) ||
    {
      status: 500,
      body: {
        msg: "Resume generation failed.",
        error: "The request could not be completed.",
        code: "RESUME_GENERATION_FAILED",
        reason: error?.message || "An unknown resume generation error occurred.",
        stage: "resume_generation",
      },
    }
  );
}
