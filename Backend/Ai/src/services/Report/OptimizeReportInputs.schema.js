import * as z from "zod";

const OptimizedReportInputsSchema = z.object({
  optimizedSelfDescription: z.string().min(1),
  optimizedJobDescription: z.string().min(1),
});

const OptimizedReportInputsJSONSchema = z.toJSONSchema(
  OptimizedReportInputsSchema
);

export {
  OptimizedReportInputsSchema,
  OptimizedReportInputsJSONSchema,
};