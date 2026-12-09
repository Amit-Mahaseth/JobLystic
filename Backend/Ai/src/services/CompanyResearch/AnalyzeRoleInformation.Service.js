
import * as z from "zod";
import createGeminiClient from "../GeminiClient.js";
import { generateGeminiContent } from "../GeminiRequest.js";
import { RoleResearchSchema } from "./RoleSearch.schema.js";
import { createAnalyzeRoleInformationPrompt } from "./AnalyzeRoleInformation.Prompt.js";

const ai = createGeminiClient();

async function AnalyzeRoleInformation({
  companyName,
  targetRole,
  jobDescription,
  pages
}) {
  const response = await generateGeminiContent(ai, {
    model: "gemini-3.5-flash-lite",
    contents: createAnalyzeRoleInformationPrompt({
      companyName,
      targetRole,
      jobDescription,
      pages,
    }),
    config: {
      responseMimeType: "application/json",
      responseSchema: z.toJSONSchema(RoleResearchSchema)
    }
  }, "role_research");

  const analysis = RoleResearchSchema.parse(
    JSON.parse(response.text)
  );

  const validUrls = new Set(pages.map(page => page.url));

  analysis.sources = analysis.sources.filter(
    source => validUrls.has(source.url)
  );

  return analysis;
}

export { AnalyzeRoleInformation };
