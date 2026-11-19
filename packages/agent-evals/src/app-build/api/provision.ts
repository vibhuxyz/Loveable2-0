import { randomBytes } from "node:crypto";
import { z } from "zod";
import type { ApiClient } from "./client";
import {
  AUTH_SECRET_BYTES,
  DEVELOPMENT_ENVIRONMENT,
  E2E_EMAIL_DOMAIN,
  E2E_PASSWORD,
  E2E_PROJECT_NAME,
  MANAGED_CREDENTIAL_MODE,
  MANAGED_INTEGRATIONS,
} from "./constants";

const RegisterResponse = z.object({ token: z.string(), user: z.object({ id: z.string() }) });
const IdResponse = z.object({ id: z.string() });
const StatusResponse = z.object({ status: z.string() });
const CONNECTED = "connected";

export interface ProvisionedProject {
  readonly client: ApiClient;
  readonly userId: string;
  readonly projectId: string;
  readonly sessionId: string;
}

async function configureManagedIntegration(client: ApiClient, projectId: string, provider: string): Promise<void> {
  const result = await client.request({
    method: "POST",
    path: `/v1/projects/${projectId}/integrations/configure`,
    schema: StatusResponse,
    body: { provider, environment: DEVELOPMENT_ENVIRONMENT, credentialMode: MANAGED_CREDENTIAL_MODE, values: {} },
  });
  if (result.status !== CONNECTED) throw new Error(`Could not connect ${provider}: status ${result.status}`);
}

async function configureAuthSecret(client: ApiClient, projectId: string): Promise<void> {
  const result = await client.request({
    method: "POST",
    path: `/v1/projects/${projectId}/environment/save-and-test`,
    schema: StatusResponse,
    body: {
      provider: "auth",
      environment: DEVELOPMENT_ENVIRONMENT,
      variables: { AUTH_SECRET: randomBytes(AUTH_SECRET_BYTES).toString("hex") },
    },
  });
  if (result.status !== CONNECTED) throw new Error(`Could not configure auth: status ${result.status}`);
}

export async function provisionProject(anonymous: ApiClient, runLabel: string): Promise<ProvisionedProject> {
  const email = `e2e-${runLabel}-${Date.now()}@${E2E_EMAIL_DOMAIN}`;
  const registered = await anonymous.request({
    method: "POST",
    path: "/auth/register",
    schema: RegisterResponse,
    body: { email, password: E2E_PASSWORD },
  });
  const client = anonymous.withToken(registered.token);
  const project = await client.request({ method: "POST", path: "/project", schema: IdResponse, body: { name: E2E_PROJECT_NAME } });
  const session = await client.request({
    method: "POST",
    path: `/project/${project.id}/session`,
    schema: IdResponse,
    body: { title: runLabel },
  });
  await Promise.all(MANAGED_INTEGRATIONS.map((provider) => configureManagedIntegration(client, project.id, provider)));
  await configureAuthSecret(client, project.id);
  return { client, userId: registered.user.id, projectId: project.id, sessionId: session.id };
}
