export { vercelErrorMessage, vercelFetch, vercelUrl, type VercelRequest } from "./api-client";
export {
  createDeployment,
  deploymentName,
  pickAlias,
  productionAlias,
  type CreateDeploymentResult,
  type CreatedDeployment,
  type DeploymentPayload,
} from "./deployments";
export { platformCredentials, resolveVercelCredentials } from "./credentials";
export { upsertVercelEnvVar, type EnvVarUpsert } from "./env-vars";
export { DRAIN_SECRET, PLATFORM_CONFIG, parsePlatformConfig, type PlatformConfig } from "./platform-config";
export type { CredentialsFailureCode, CredentialsResult, VercelCredentials } from "./types";
export { pauseVercelProject, unpauseVercelProject, type ControlResult } from "./project-control";
export {
  addProjectDomain,
  getDomainConfig,
  getProjectDomain,
  removeProjectDomain,
  verifyProjectDomain,
  type VercelDomainConfig,
  type VercelProjectDomain,
  type VercelResult,
} from "./domains";
