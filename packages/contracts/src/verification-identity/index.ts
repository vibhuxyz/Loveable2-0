import { z } from "zod";

export const ABSENT_ARTIFACT = "none";

export const VerificationIdentitySchema = z.object({
  treeHash: z.string().min(1),
  lockfileSha256: z.string().min(1),
  buildIdSha256: z.string().min(1),
  runtimeConfigSha256: z.string().min(1),
});

export type VerificationIdentity = z.infer<typeof VerificationIdentitySchema>;
