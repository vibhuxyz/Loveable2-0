import { log } from "../../log";
import { upsertVercelEnvVar, type VercelCredentials } from "../../vercel";

const ENV_UPSERT_CONCURRENCY = 4;

export async function persistProductionEnv(input: {
  credentials: VercelCredentials;
  vercelProjectId: string;
  projectId: string;
  env: Readonly<Record<string, string>>;
}): Promise<void> {
  const entries = Object.entries(input.env)
    .filter(([, value]) => value.length > 0)
    .sort(([a], [b]) => a.localeCompare(b));
  for (let start = 0; start < entries.length; start += ENV_UPSERT_CONCURRENCY) {
    const batch = entries.slice(start, start + ENV_UPSERT_CONCURRENCY);
    const results = await Promise.allSettled(
      batch.map(([key, value]) =>
        upsertVercelEnvVar(input.credentials, { vercelProjectId: input.vercelProjectId, key, value, target: ["production"] }),
      ),
    );
    results.forEach((result, index) => {
      if (result.status === "fulfilled") return;
      log.error("failed to persist production env on Vercel", {
        projectId: input.projectId,
        key: batch[index]?.[0],
        err: result.reason instanceof Error ? result.reason.message : String(result.reason),
      });
    });
  }
}
