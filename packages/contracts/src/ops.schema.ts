import { z } from "zod";
import { CHARGE_PURPOSES } from "./billing/purposes";

export const OpsHealthStatusSchema = z.enum(["ok", "down", "idle", "unconfigured"]);
export type OpsHealthStatus = z.infer<typeof OpsHealthStatusSchema>;

export const OpsHealthProbeSchema = z.object({
  name: z.string(),
  status: OpsHealthStatusSchema,
  detail: z.string(),
  latencyMs: z.number().nullable(),
});
export type OpsHealthProbe = z.infer<typeof OpsHealthProbeSchema>;

export const OpsMetricToneSchema = z.enum(["ok", "warn", "neutral"]);
export const OpsMetricSchema = z.object({
  key: z.string(),
  label: z.string(),
  value: z.string(),
  hint: z.string(),
  targetMs: z.number().nullable(),
  sampleMs: z.number().nullable(),
  tone: OpsMetricToneSchema,
});
export type OpsMetric = z.infer<typeof OpsMetricSchema>;

export const OpsBarSchema = z.object({
  id: z.string(),
  label: z.string(),
  firstReplyMs: z.number().nullable(),
  remainderMs: z.number().nullable(),
  totalMs: z.number().nullable(),
});
export type OpsBar = z.infer<typeof OpsBarSchema>;

export const OpsErrorGroupSchema = z.object({
  key: z.string(),
  count: z.number().int().nonnegative(),
});
export type OpsErrorGroup = z.infer<typeof OpsErrorGroupSchema>;

export const OpsCostSchema = z.object({
  credits: z.number(),
  costUsd: z.number(),
  tokenIn: z.number().int().nonnegative(),
  tokenOut: z.number().int().nonnegative(),
  jobCount: z.number().int().nonnegative(),
});
export type OpsCost = z.infer<typeof OpsCostSchema>;

export const OpsPurposeSpendSchema = z.object({
  purpose: z.enum(CHARGE_PURPOSES).nullable(),
  credits: z.number().int().nonnegative(),
  calls: z.number().int().nonnegative(),
});
export type OpsPurposeSpend = z.infer<typeof OpsPurposeSpendSchema>;

export const OpsSessionRowSchema = z.object({
  id: z.string(),
  label: z.string(),
  projectName: z.string(),
  status: z.string(),
  startedAt: z.string(),
  turnCount: z.number().int().nonnegative(),
  errorCount: z.number().int().nonnegative(),
  isStale: z.boolean(),
});
export type OpsSessionRow = z.infer<typeof OpsSessionRowSchema>;

export const OpsTurnRowSchema = z.object({
  id: z.string(),
  sessionId: z.string(),
  sessionLabel: z.string(),
  turn: z.number().int().positive(),
  startedAt: z.string(),
  firstReplyMs: z.number().nullable(),
  totalMs: z.number().nullable(),
  status: z.string(),
});
export type OpsTurnRow = z.infer<typeof OpsTurnRowSchema>;

export const OpsEventLevelSchema = z.enum(["INFO", "WARN", "ERROR"]);
export const OpsEventRowSchema = z.object({
  id: z.string(),
  at: z.string(),
  level: OpsEventLevelSchema,
  event: z.string(),
  sessionLabel: z.string(),
  details: z.string(),
});
export type OpsEventRow = z.infer<typeof OpsEventRowSchema>;

export const OpsOverviewSchema = z.object({
  generatedAt: z.string(),
  health: z.array(OpsHealthProbeSchema),
  metrics: z.array(OpsMetricSchema),
  bars: z.array(OpsBarSchema),
  errors: z.object({
    total: z.number().int().nonnegative(),
    groups: z.array(OpsErrorGroupSchema),
  }),
  cost: OpsCostSchema,
  spendByPurpose: z.array(OpsPurposeSpendSchema),
  sessions: z.array(OpsSessionRowSchema),
  turns: z.array(OpsTurnRowSchema),
  events: z.array(OpsEventRowSchema),
  activeJobs: z.number().int().nonnegative(),
});
export type OpsOverview = z.infer<typeof OpsOverviewSchema>;
