import { decryptSecret, prisma, type Project } from "@repo/db";
import { PLATFORM_CONFIG, type PlatformConfig } from "./platform-config";
import type { CredentialsResult } from "./types";

type HostingMode = Project["hostingMode"];

export function platformCredentials(config: PlatformConfig | null): CredentialsResult {
  if (!config) {
    return {
      ok: false,
      code: "PLATFORM_NOT_CONFIGURED",
      message: "Hosting is not configured on this server. Set VERCEL_PLATFORM_TOKEN and VERCEL_PLATFORM_TEAM_ID.",
    };
  }
  return { ok: true, credentials: { accessToken: config.token, teamId: config.teamId } };
}

async function userCredentials(userId: string): Promise<CredentialsResult> {
  const connection = await prisma.vercelConnection.findUnique({
    where: { userId },
    select: { encryptedToken: true, teamId: true },
  });
  if (!connection) {
    return { ok: false, code: "NOT_CONNECTED", message: "Not connected to Vercel yet. Connect first." };
  }
  return {
    ok: true,
    credentials: { accessToken: decryptSecret(connection.encryptedToken), teamId: connection.teamId },
  };
}

export function resolveVercelCredentials(project: {
  userId: string;
  hostingMode: HostingMode;
}): Promise<CredentialsResult> {
  if (project.hostingMode === "PLATFORM") return Promise.resolve(platformCredentials(PLATFORM_CONFIG));
  return userCredentials(project.userId);
}
