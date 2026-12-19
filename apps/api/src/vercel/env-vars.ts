import { vercelFetch, vercelUrl } from "./api-client";
import type { VercelCredentials } from "./types";

export interface EnvVarUpsert {
  readonly vercelProjectId: string;
  readonly key: string;
  readonly value: string;
  readonly target: readonly string[];
}

export async function upsertVercelEnvVar(credentials: VercelCredentials, input: EnvVarUpsert): Promise<void> {
  const url = vercelUrl(`/v10/projects/${input.vercelProjectId}/env`, credentials.teamId);
  url.searchParams.set("upsert", "true");
  const response = await vercelFetch(credentials, url, {
    method: "POST",
    body: { key: input.key, value: input.value, type: "encrypted", target: input.target },
  });
  if (!response.ok) {
    throw new Error(`Vercel env upsert failed for ${input.key} (${response.status})`);
  }
}
