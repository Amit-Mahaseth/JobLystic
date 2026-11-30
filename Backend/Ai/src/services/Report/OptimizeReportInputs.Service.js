import createGeminiClient from "../GeminiClient.js";
import { generateGeminiContent } from "../GeminiRequest.js";
import {
  OptimizedReportInputsSchema,
  OptimizedReportInputsJSONSchema,
} from "./OptimizeReportInputs.schema.js";

const ai = createGeminiClient();

async function OptimizeReportInputs({
  selfDescription,
  jobDescription,
}) {
  const prompt = `
You are an expert technical recruiter and professional content editor.

Your task is to optimize the candidate's self-description and the
target job description for accurate interview preparation analysis.

SELF DESCRIPTION:
- Improve grammar and readability with minimal edits; remove genuine
  repetition while preserving meaningful details and the stated experience
  and proficiency level.
- Never add skills, experience, achievements, qualifications, or goals.
  Do not convert familiarity or learning goals into professional experience
  or existing skills.

JOB DESCRIPTION:
- Improve readability without changing seniority or requirements.
- Preserve all meaningful responsibilities, skills, tools, qualifications,
  and numerical details. Keep required and preferred skills distinct where
  the source distinguishes them.
- Do not add, remove, or infer requirements.

FORMATTING:
- Normalize excessive spaces, blank lines, decorative symbols, and markdown
  artifacts. Preserve meaningful headings, bullets, punctuation, URLs,
  contact details, version numbers, and technical symbols.
- Preserve the original meaning; do not summarize away information or
  generate interview analysis. If the input is already clear, leave it mostly
  unchanged.

CANDIDATE SELF DESCRIPTION:

${selfDescription?.trim() || "Not provided"}

TARGET JOB DESCRIPTION:

${jobDescription}
`;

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