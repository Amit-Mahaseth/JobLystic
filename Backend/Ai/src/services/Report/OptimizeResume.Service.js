
import createGeminiClient from "../GeminiClient.js";
import { generateGeminiContent } from "../GeminiRequest.js";
import {
  OptimizedResumeSchema,
  OptimizedResumeJSONSchema,
} from "./OptimizeResume.schema.js";

const ai = createGeminiClient();

async function OptimizeResumeText(resumeText) {
  const prompt = `
You are an expert resume editor.

Your task is to optimize the extracted resume text while preserving
all important factual information.

OPTIMIZATION RULES:

- Make minimal edits for grammar, clarity, and professional wording; leave
  already clear content unchanged.
- Remove genuine repetition, decorative symbols, formatting artifacts,
  excessive spaces, and repeated blank lines. Preserve meaningful headings,
  sections, and bullet points.
- Preserve all facts and useful detail: skills and exact technical terms,
  project names/features/architecture, responsibilities, achievements,
  education, grades, dates, certifications, hackathons, URLs, and contacts.
- Do not invent, assume, exaggerate, summarize away, or change the specificity
  or meaning of any information. Do not convert exposure into proficiency.
- Return clean, readable plain text only. Do not create a new resume or add
  advice.

ORIGINAL RESUME:

${resumeText}
`;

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
