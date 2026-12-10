import { prisma } from "@repo/db";
import { createApiClient, E2E_PASSWORD } from "./api";
import { z } from "zod";
import { checkBuiltApp, type CheckedApp } from "./check-built-app";
import type { CheckSuite } from "./specs";

const LoginResponse = z.object({ token: z.string() });

export interface RecheckInput {
  readonly apiUrl: string;
  readonly projectId: string;
  readonly sessionId: string;
  readonly runLabel: string;
  readonly isImageUploadExpected: boolean;
  readonly suite: CheckSuite;
  readonly onProgress: (line: string) => void;
}

export async function recheckApp(input: RecheckInput): Promise<CheckedApp> {
  const project = await prisma.project.findUniqueOrThrow({ where: { id: input.projectId }, select: { user: { select: { email: true } } } });
  const anonymous = createApiClient(input.apiUrl);
  const login = await anonymous.request({ method: "POST", path: "/auth/login", schema: LoginResponse, body: { email: project.user.email, password: E2E_PASSWORD } });
  return checkBuiltApp({ ...input, client: anonymous.withToken(login.token) });
}
