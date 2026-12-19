import { z } from "zod";

export const DrainLogSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  timestamp: z.number(),
  source: z.string(),
  environment: z.string().optional(),
  requestId: z.string().optional(),
  proxy: z
    .object({
      timestamp: z.number().optional(),
      method: z.string(),
      path: z.string().optional(),
      statusCode: z.number().optional(),
      userAgent: z.array(z.string()).optional(),
    })
    .optional(),
});

export type DrainLog = z.infer<typeof DrainLogSchema>;
