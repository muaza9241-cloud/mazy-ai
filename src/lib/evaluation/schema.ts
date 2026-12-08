import { z } from "zod";

export const rubricScoresSchema = z.object({
  technicalAccuracy: z.number().int().min(0).max(100),
  communication: z.number().int().min(0).max(100),
  structure: z.number().int().min(0).max(100),
  depth: z.number().int().min(0).max(100),
  clarity: z.number().int().min(0).max(100),
});

export const evaluationReportSchema = z.object({
  overallScore: z.number().int().min(0).max(100),
  rubricScores: rubricScoresSchema,
  summary: z.string().min(10).max(1200),
  strengths: z.array(z.string().min(3)).min(2).max(5),
  improvements: z.array(z.string().min(3)).min(2).max(5),
  recommendedNextStep: z.string().min(10).max(500),
});

export type EvaluationReportPayload = z.infer<typeof evaluationReportSchema>;
