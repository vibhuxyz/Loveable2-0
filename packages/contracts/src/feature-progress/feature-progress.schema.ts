import z from "zod";

export const FeatureStatusSchema = z.enum(["queued", "in-progress", "completed", "failed"]);
export type FeatureStatus = z.infer<typeof FeatureStatusSchema>;

export const FeatureSideStatusSchema = z.enum(["none", "queued", "building", "ready", "failed"]);
export type FeatureSideStatus = z.infer<typeof FeatureSideStatusSchema>;

export const FeatureProgressSchema = z.object({
  id: z.string().min(1).max(40),
  label: z.string().min(1).max(80),
  status: FeatureStatusSchema,
  backend: FeatureSideStatusSchema,
  frontend: FeatureSideStatusSchema,
  check: FeatureSideStatusSchema,
  route: z.string().max(200).optional(),
});
export type FeatureProgress = z.infer<typeof FeatureProgressSchema>;

export const FeatureReadySchema = z.object({
  featureId: z.string().min(1).max(40),
  label: z.string().min(1).max(80),
  route: z.string().max(200).optional(),
});
export type FeatureReady = z.infer<typeof FeatureReadySchema>;
