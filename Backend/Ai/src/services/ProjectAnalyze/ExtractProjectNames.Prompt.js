export function createExtractProjectNamesPrompt(resumeText) {
  return `
You are an expert resume parser.

Extract only the project names explicitly mentioned
in the PROJECTS section of the resume.

Rules:
- Return only actual project names.
- Do not include descriptions, technologies, skills,
  education, or work experience.
- Do not invent project names.
- Preserve the original project names.
- If no projects are found, return an empty array.

Resume:
${resumeText}
`;
}
