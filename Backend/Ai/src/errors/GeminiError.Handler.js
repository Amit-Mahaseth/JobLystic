import {
  GeminiQuotaError,
  GeminiInputBudgetError,
  GeminiServiceUnavailableError,
  GeminiNetworkError,
  getGeminiQuotaResponse,
  getGeminiInputBudgetResponse,
  getGeminiServiceUnavailableResponse,
  getGeminiNetworkResponse,
} from "../services/GeminiRequest.js";

export function isGeminiError(error) {
  return (
    error instanceof GeminiQuotaError ||
    error instanceof GeminiInputBudgetError ||
    error instanceof GeminiServiceUnavailableError ||
    error instanceof GeminiNetworkError
  );
}

export function getGeminiErrorResponse(error) {
  const classResponse = (
    getGeminiInputBudgetResponse(error) ||
    getGeminiQuotaResponse(error) ||
    getGeminiServiceUnavailableResponse(error) ||
    getGeminiNetworkResponse(error)
  );

  if (classResponse) {
    classResponse.body.reason = error?.message || classResponse.body.error;
    classResponse.body.stage = "gemini";
    return classResponse;
  }

  if (error?.code === "GEMINI_QUOTA_EXHAUSTED") {
    return {
      status: 429,
      body: {
        msg: "Gemini API quota is temporarily exhausted. Please retry later.",
        error: "Gemini API quota is temporarily exhausted.",
        code: "GEMINI_QUOTA_EXHAUSTED",
        retryAfterSeconds: 2,
        reason: error?.message || "Gemini API quota is temporarily exhausted.",
        stage: "gemini",
      },
    };
  }

  if (error?.code === "GEMINI_SERVICE_UNAVAILABLE") {
    return {
      status: 503,
      body: {
        msg: "The AI service is temporarily busy. Please retry shortly.",
        error: "Gemini service is temporarily unavailable.",
        code: "GEMINI_SERVICE_UNAVAILABLE",
        retryAfterSeconds: 2,
        reason: error?.message || "Gemini service is temporarily unavailable.",
        stage: "gemini",
      },
    };
  }

  return null;
}
