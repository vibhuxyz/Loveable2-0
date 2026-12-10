import { z } from "zod";

export const DeployBodySchema = z
  .object({
    target: z.enum(["head", "last-verified"]).default("head"),
    acknowledgeUnchecked: z.boolean().default(false),
  })
  .default({ target: "head", acknowledgeUnchecked: false });

export type DeployBody = z.infer<typeof DeployBodySchema>;
