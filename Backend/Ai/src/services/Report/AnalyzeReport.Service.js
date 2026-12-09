import createGeminiClient from "../GeminiClient.js"
import { generateGeminiContent } from "../GeminiRequest.js";
import { responseJsonSchema } from "./AnalyzeReport.schema.js";
import { createInterviewReportPrompt } from "./AnalyzeReport.Prompt.js";

const ai = createGeminiClient()

/**
 * Generates an evidence-based interview preparation report using Google Gemini structured outputs.
 *
 * @param {Object} params - Input candidate and target role parameters.
 * @param {string} params.resume - Extracted plain text of the candidate's resume.
 * @param {string} params.SelfDescription - Candidate's personal background and self-description.
 * @param {string} params.jobDescription - Target job requirements and description.
 * @returns {Promise<Object>} Parsed interview report adhering to InterviewReportSchema.
 */
async function InterviewReport({ resume, SelfDescription, jobDescription }) {
  const prompt = createInterviewReportPrompt({
    resume,
    SelfDescription,
    jobDescription,
  });

  const response = await generateGeminiContent(ai, {
    model: "gemini-3.5-flash-lite",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: responseJsonSchema
    }
  }, "interview_report")

  return JSON.parse(response.text)
}

export { InterviewReport }