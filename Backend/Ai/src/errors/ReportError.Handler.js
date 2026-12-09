import { getGeminiErrorResponse } from "./GeminiError.Handler.js";
import { getMongoErrorResponse } from "./MongoError.Handler.js";

export function getReportErrorResponse(error) {
  return (
    getGeminiErrorResponse(error) ||
    getMongoErrorResponse(error) ||
    {
      status: 500,
      body: {
        msg: "internal Server Err",
        error: error?.message || "The request could not be completed.",
      },
    }
  );
}
