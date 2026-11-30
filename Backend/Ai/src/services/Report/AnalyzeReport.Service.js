import createGeminiClient from "../GeminiClient.js"
import { generateGeminiContent } from "../GeminiRequest.js";
import { responseJsonSchema } from "./AnalyzeReport.schema.js";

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

  const prompt = `
You are an expert technical interviewer and career-readiness evaluator.

Your task is to generate a detailed, evidence-based interview preparation
report using the candidate's resume, self-description, and target job description.

CANDIDATE INFORMATION

Resume:
${resume}

Self Description:
${SelfDescription?.trim() || "Not provided"}

Job Description:
${jobDescription}

REPORT METADATA

- Generate reportTitle as a concise, useful title for this analysis.
- Identify targetRole from the job description. Use "Not specified" if the role cannot be identified.
- Generate resumeTitle from details explicitly present in the resume. Do not invent a person's name or qualifications; use a concise professional label if no name is clear.


ANALYSIS RULES

- Use only the resume, self-description, and job description as evidence.
- Treat the resume and self-description as evidence of the candidate;
  the job description defines role requirements, not candidate experience.
- Never invent projects, features, architecture, implementation or debugging
  details, decisions, achievements, qualifications, or metrics.
- A listed technology confirms mention or exposure only, not proficiency.
- Distinguish explicit evidence from reasonable inference; label inferences
  and state when evidence is insufficient.
- Base skill gaps and readiness scores on demonstrated evidence and role
  requirements. Lower confidence and assessment coverage when evidence is
  limited; do not use unsupported precision.
- Generate relevant technical and behavioral questions, preparation ideas,
  a learning roadmap, and company-type readiness using the supplied schema.
- Answers must be realistic for the candidate to explain. Do not put
  hypothetical implementation details in the candidate's voice. When
  specifics are missing, label the answer "Suggested preparation example:"
  and describe it as an example to learn, not past experience.
- Keep technical explanations accurate, concise, and actionable.

OUTPUT REQUIREMENTS

1. Return the complete report using the supplied structured output schema.

2. Follow the schema's field names, data types, arrays, enums, and
   numeric constraints exactly.

3. Keep recommendations specific, concise, technically sound, and
   useful for interview preparation and real-world development.

4. Ensure the report is internally consistent, with readiness scores,
   skill gaps, explanations, and recommendations aligned with the evidence.
`;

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