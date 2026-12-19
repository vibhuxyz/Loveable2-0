import { prisma, runDeploymentPreflight, type Project } from "@repo/db";
import { checkRuntimeKeys, resolveDeploySource, type DeployBody, type DeploySource } from "../../deploy";
import { log } from "../../log";
import {
  createDeployment,
  deploymentName,
  productionAlias,
  resolveVercelCredentials,
  type CreatedDeployment,
  type VercelCredentials,
} from "../../vercel";
import { checkSiteGate } from "../gate";
import { buildDeployEnv } from "./build-deploy-env";
import { persistProductionEnv } from "./persist-production-env";
import { deployFailure, type DeployFailure, type DeployOutcome } from "./types";

export type DeployProject = Pick<Project, "id" | "name" | "userId" | "templateId" | "hostingMode" | "vercelProjectId">;

type ReadySource = Extract<DeploySource, { ok: true }>;
type Prepared = { ok: true; credentials: VercelCredentials; source: ReadySource };

const CREDENTIAL_FAILURE_STATUS = { NOT_CONNECTED: 400, PLATFORM_NOT_CONFIGURED: 503 } as const;

async function prepare(project: DeployProject, body: DeployBody): Promise<Prepared | DeployFailure> {
  const credentials = await resolveVercelCredentials(project);
  if (!credentials.ok) return deployFailure(CREDENTIAL_FAILURE_STATUS[credentials.code], credentials.code, credentials.message);
  const gate = await checkSiteGate(project);
  if (!gate.ok) return deployFailure(422, gate.code, gate.message, gate.details);
  const preflight = await runDeploymentPreflight({ projectId: project.id, targetEnvironment: "production" });
  if (!preflight.ok) {
    const message = `Deployment preflight failed: ${preflight.errors.join("; ")}`;
    return { ok: false, status: 422, body: { error: { code: "DEPLOY_PREFLIGHT_FAILED", message }, details: preflight.errors, checks: preflight.checks } };
  }
  const source = await resolveDeploySource({ projectId: project.id, userId: project.userId, body });
  if (!source.ok) return deployFailure(source.status, source.code, source.message, { lastVerifiedSha: source.lastVerifiedSha });
  return { ok: true, credentials: credentials.credentials, source };
}

async function recordVercelProject(project: DeployProject, deployment: CreatedDeployment, isLinkLost: boolean): Promise<string | null> {
  const previous = isLinkLost ? null : project.vercelProjectId;
  const next = deployment.projectId ?? previous;
  if (next !== project.vercelProjectId) {
    await prisma.project.update({ where: { id: project.id }, data: { vercelProjectId: next } });
  }
  return next;
}

function frameworkFor(templateId: string): "nextjs" | "vite" {
  return templateId === "nextjs-fullstack" ? "nextjs" : "vite";
}

export async function deployProject(project: DeployProject, body: DeployBody): Promise<DeployOutcome> {
  const prepared = await prepare(project, body);
  if (!prepared.ok) return prepared;
  const { credentials, source } = prepared;

  const env = await buildDeployEnv(project, project.userId);
  const runtimeKeys = source.identity ? checkRuntimeKeys(source.identity, new Set(Object.keys(env))) : null;
  if (runtimeKeys?.kind === "missing") {
    const message = `Production is missing settings the verified version ran with: ${runtimeKeys.keys.join(", ")}. Add them for production, then deploy again.`;
    return deployFailure(422, "RUNTIME_CONFIG_CHANGED", message, { keys: runtimeKeys.keys });
  }
  log.info("deploying a bound commit", { projectId: project.id, hostingMode: project.hostingMode, deployedCommit: source.sha, verifiedTreeHash: source.identity?.treeHash ?? null, runtimeKeys: runtimeKeys?.kind ?? "not-verified" });

  const name = deploymentName(project.name, project.id);
  const created = await createDeployment(credentials, { name, vercelProjectId: project.vercelProjectId, files: source.files, framework: frameworkFor(project.templateId), env });
  if (!created.ok) {
    log.error("Vercel deploy failed", { projectId: project.id, status: created.status, message: created.message });
    return deployFailure(502, "VERCEL_DEPLOY_FAILED", created.message);
  }

  const vercelProjectId = await recordVercelProject(project, created.deployment, created.isLinkLost);
  if (vercelProjectId) await persistProductionEnv({ credentials, vercelProjectId, projectId: project.id, env });
  const alias = await productionAlias({ deploymentAliases: created.deployment.alias, vercelProjectId, credentials });
  return {
    ok: true,
    id: created.deployment.id,
    url: `https://${created.deployment.url}`,
    aliasUrl: alias ? `https://${alias}` : null,
    readyState: created.deployment.readyState,
    deployedCommit: source.sha,
    verifiedTreeHash: source.identity?.treeHash ?? null,
  };
}
