export function createOptimizeResumePrompt(resumeText) {
  return `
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
}
