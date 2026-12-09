
import * as z from "zod";
import createGeminiClient from "../GeminiClient.js";
import { generateGeminiContent } from "../GeminiRequest.js";
import { CompanyResearchSchema } from "./CompanyResearch.schema.js";
import { createAnalyzeCompanyInformationPrompt } from "./AnalyzeCompanyInformation.Prompt.js";

const ai = createGeminiClient();

async function AnalyzeCompanyInformation({
  companyName,
  pages
}) {
  const response = await generateGeminiContent(ai, {
    model: "gemini-3.5-flash-lite",
    contents: createAnalyzeCompanyInformationPrompt({ companyName, pages }),
    config: {
      responseMimeType: "application/json",
      responseSchema: z.toJSONSchema(CompanyResearchSchema)
    }
  }, "company_research");

  const analysis = CompanyResearchSchema.parse(
    JSON.parse(response.text)
  );

  const validUrls = new Set(pages.map(page => page.url));

  analysis.sources = analysis.sources.filter(
    source => validUrls.has(source.url)
  );

  return analysis;
}

export { AnalyzeCompanyInformation };
