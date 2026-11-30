
import * as z from "zod";

const OptimizedResumeSchema = z.object({
  optimizedText: z.string().min(1),
});

const OptimizedResumeJSONSchema = z.toJSONSchema(
  OptimizedResumeSchema
);

export {
  OptimizedResumeSchema,
  OptimizedResumeJSONSchema,
};
