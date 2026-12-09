
import createGeminiClient from "../GeminiClient.js";
import { generateGeminiContent } from "../GeminiRequest.js";
import {
  OptimizedResumeSchema,
  OptimizedResumeJSONSchema,
} from "./OptimizeResume.schema.js";
import { createOptimizeResumePrompt } from "./OptimizeResume.Prompt.js";

const ai = createGeminiClient();

async function OptimizeResumeText(resumeText) {
  const prompt = createOptimizeResumePrompt(resumeText);

  const response = await generateGeminiContent(ai, {
    model: "gemini-3.5-flash-lite",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: OptimizedResumeJSONSchema,
    },
  }, "resume_analysis");

  const result = OptimizedResumeSchema.parse(
    JSON.parse(response.text)
  );

  return result.optimizedText.trim();
}

export default OptimizeResumeText;
