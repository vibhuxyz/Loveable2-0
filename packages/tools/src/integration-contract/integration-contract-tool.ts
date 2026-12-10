import { knownIntegrationProviders, renderIntegrationContract } from "@repo/contracts";
import { z } from "zod";

const MAX_PROVIDER_CHARS = 40;

export const integrationContractArgs = z.object({
  provider: z.string().min(1).max(MAX_PROVIDER_CHARS).describe("Provider name, for example email, razorpay, cloudinary, google-oauth or mongodb"),
});

export function integrationContractTool(args: z.infer<typeof integrationContractArgs>): string {
  const provider = args.provider.trim().toLowerCase();
  const rendered = renderIntegrationContract(provider);
  if (rendered) return rendered;
  return `Error: there is no integration contract for "${provider.replace(/\s+/g, " ")}". Known providers: ${knownIntegrationProviders().join(", ")}. Do not call any other gateway path.`;
}
