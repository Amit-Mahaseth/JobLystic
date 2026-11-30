
import * as z from "zod";

const CompanyResearchSchema = z.object({
  companyOverview: z.string(),
  industry: z.string(),

  productsAndServices: z.array(z.string()),
  companyValues: z.array(z.string()),

  sources: z.array(
    z.object({
      title: z.string(),
      url: z.string(),
      sourceType: z.string(),
      confidence: z.enum(["high", "medium", "low"])
    })
  )
});

export { CompanyResearchSchema };
