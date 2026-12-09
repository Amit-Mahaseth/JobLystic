import createGeminiClient from "../GeminiClient.js";
import { generateGeminiContent } from "../GeminiRequest.js";
import {
  OptimizedReportInputsSchema,
  OptimizedReportInputsJSONSchema,
} from "./OptimizeReportInputs.schema.js";
import { createOptimizeReportInputsPrompt } from "./OptimizeReportInputs.Prompt.js";

const ai = createGeminiClient();

async function OptimizeReportInputs({
  selfDescription,
  jobDescription,
}) {
  const prompt = createOptimizeReportInputsPrompt({
    selfDescription,
    jobDescription,
  });

  const response = await generateGeminiContent(ai, {
    model: "gemini-3.5-flash-lite",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: OptimizedReportInputsJSONSchema,
    },
  }, "interview_report");

  const result = OptimizedReportInputsSchema.parse(
    JSON.parse(response.text)
  );

  return {
    optimizedSelfDescription: result.optimizedSelfDescription.trim(),
    optimizedJobDescription: result.optimizedJobDescription.trim(),
  };
}

export default OptimizeReportInputs;