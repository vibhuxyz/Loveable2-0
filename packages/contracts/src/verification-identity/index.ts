import { z } from "zod";

export const ABSENT_ARTIFACT = "none";
export const MAX_RUNTIME_CONFIG_KEYS = 200;

export const VerificationIdentitySchema = z.object({
  treeHash: z.string().min(1),
  lockfileSha256: z.string().min(1),
  buildIdSha256: z.string().min(1),
  runtimeConfigSha256: z.string().min(1),
  runtimeConfigKeys: z.array(z.string().min(1)).max(MAX_RUNTIME_CONFIG_KEYS).optional(),
});

export type VerificationIdentity = z.infer<typeof VerificationIdentitySchema>;
