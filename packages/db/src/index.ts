export * from "./lib/prisma";
export * from "./lib/crypto";
export * from "./lib/job-store";
export {
  ScopedProjectDb,
  getProjectDb,
  toProjectDatabaseName,
  toProjectDatabaseUsername,
  PROJECT_DB_ENVIRONMENTS,
  ATLAS_SHARED_TIER_DB_NAME_MAX_BYTES,
} from "./lib/project-db";
export type { ProjectDbEnvironment } from "./lib/project-db";
export { provisionProjectDatabase } from "./lib/provision-project-database";
export type {
  ProvisionProjectDatabaseInput,
  ProvisionProjectDatabaseResult,
  ProvisionDeps,
} from "./lib/provision-project-database";
export {
  getProjectRuntimeMongoUri,
  getProjectRuntimeEnv,
  tryGetProjectRuntimeEnv,
} from "./lib/project-database-env";
export { maskSecretValue } from "./lib/secret-mask";
export { generateSafeEnvExample } from "./lib/env-example";
export {
  MongoDatabaseProvider,
  mongoDatabaseProvider,
  getDatabaseProvider,
} from "./lib/database-provider";
export type {
  DatabaseProvider,
  DatabaseConnectionTestResult,
} from "./lib/database-provider";
export {
  syncManifestToRegistry,
  setProjectEnvironmentVariable,
  deleteProjectEnvironmentVariable,
  resolveProjectRuntimeEnvVars,
  getEnvironmentOverview,
} from "./lib/environment-registry";
export { testIntegration } from "./lib/integration-tester";
export { runDeploymentPreflight } from "./lib/preflight-check";
export * from "./email";
export { scheduleProjectDatabaseDeletions } from "./lib/schedule-database-deletion";
export { reapDueDatabaseDeletions } from "./lib/reap-database-deletions";
export { ProjectDatabaseError } from "./lib/project-database-errors";
export type { ProjectDatabaseErrorCode } from "./lib/project-database-errors";
export { redactSecrets } from "./lib/mongo-redact";
export { environmentSecretKey, writeProjectEnvironmentVariable } from "./secrets";
export {
  saveIntegrationConfiguration,
  disconnectIntegrationConfiguration,
  reserveIntegrationUsage,
  completeIntegrationUsage,
  getIntegrationUsageSummary,
} from "./integrations";
export {
  buildIntegrationGatewayEnv,
  canUseManagedCredentials,
  findIntegrationProjectScope,
  getProjectIntegrationToken,
  managedCredentials,
  resolveSandboxRuntimeEnv,
  rotateProjectIntegrationToken,
  testManagedIntegration,
} from "./integration-runtime";
export type { ManagedCredentials, ManagedTestResult } from "./integration-runtime";
export { recordIntegrationTestResult, runIntegrationTest } from "./integration-status";
export type { IntegrationTestOutcome, IntegrationTestRecord } from "./integration-status";
export type { EnvironmentOverviewResult } from "./lib/environment-overview";
export {
  answerAgentQuestion,
  createAgentQuestion,
  dismissAgentQuestion,
  expireAgentQuestion,
  getAgentQuestion,
  getAgentQuestionOutcome,
  listPendingAgentQuestions,
  validateAgentQuestionAnswers,
} from "./agent-question";
export type {
  AgentQuestionOutcome,
  AnswerValidation,
  ResolveAgentQuestionResult,
  SkippedAgentQuestion,
} from "./agent-question";
export {
  dismissIntegrationRequest,
  expireIntegrationRequests,
  isDevelopmentSatisfied,
  listPendingIntegrationRequests,
  openIntegrationRequest,
  openRequiredIntegrationRequests,
  settleIntegrationRequests,
} from "./integration-request";
export type { IntegrationRequestOutcome, OpenedIntegrationRequest } from "./integration-request";
export { loadProjectMemoryRows } from "./project-memory";
export { pollUntil } from "./waiting";
export type { PollOutcome } from "./waiting";
export type { UsageReservation } from "./integrations";
export type { IntegrationUsageSummary } from "./integrations";
export { scopedMongoUri } from "./lib/mongodb-uri";
export * from "./attachment";
export { createMongoAdmin, getMongoAdmin } from "./lib/mongo-admin";
export type { MongoAdmin } from "./lib/mongo-admin";
export { closeMongoClient, getMongoClient } from "./lib/mongo-client";
export { loadMongoEnv, clearMongoEnvCache } from "./lib/mongo-env";
export {
  Prisma,
  JobStatus,
  TaskType,
  TaskStatus,
  RunStatus,
  TaskAttemptStatus,
  ChangeRequestStatus,
  ProjectDatabaseStatus,
  ProjectDatabaseEnvironment,
  ProjectDatabaseProvider,
  ProjectDatabaseIsolation,
} from "../generated/prisma/client";
export type {
  User,
  Project,
  Session,
  Approval,
  Message,
  Job,
  TurnRecord,
  BillingEntry,
  Secret,
  Blueprint,
  Task,
  Run,
  TaskAttempt,
  RunEvent,
  ChangeRequest,
  RiskTier,
  Capability,
  RunTrigger,
  ProjectDatabase,
  DatabaseDeletion,
  ProjectIntegration,
  ProjectIntegrationEnvironment,
  IntegrationUsage,
  ProjectIntegrationAccessToken,
  IntegrationPayment,
  IntegrationWebhookEvent,
  IntegrationAuditEvent,
  ProjectEnvironmentVariable,
} from "../generated/prisma/client";
export { StaleLeaseError, assertFenceCurrent, isFenceCurrent, withJobFence, type JobFenceRef } from "./lib/job-fence";
export { chargeUsage, ledgerTotalForJob, type ChargeResult, type LedgerReconciliation, type UsageCharge } from "./lib/billing-ledger";
export { getTurnRecord, markTurnCommitted, markTurnCompleted, startTurnRecord, type TurnCommitFields, type TurnStatus } from "./lib/turn-record";
export {
  clearMergeIntent,
  lastVerifiedMerge,
  markTurnMerged,
  parseMergeIntent,
  recordMergeIntent,
  verdictForMergeSha,
  verdictsForCandidateShas,
  verifiedMergeRecord,
  type MergeIntent,
  type MergedCommit,
  type VerifiedMergeRecord,
} from "./turn-merge";
export { recordDeployAudit, type DeployAuditEntry } from "./deploy-audit";
export { importLegacyHandoff, latestProjectHandoff, saveAgentHandoff, type AgentHandoff, type LegacyHandoff, type StoredHandoff } from "./project-handoff";
export {
  MAX_GRANT_CREDITS,
  applyGrant,
  chargeCall,
  creditsAsNumber,
  toSessionTotals,
  isUniqueViolation,
  ensureHold,
  grantCredits,
  grantTopUp,
  holdRemainingCredits,
  ledgerBalance,
  parseUsdToCredits,
  releaseHold,
  releaseSettledHolds,
  spendableCredits,
  topUpKey,
} from "./credit-wallet";
export type { SessionTotals, CallCharge, CallChargeResult, GrantInput, GrantKind, GrantResult, HoldState, LedgerBalance, TopUpInput, TopUpResult, UsdParseResult } from "./credit-wallet";
export { databaseLeaks, pingDatabase } from "./harness-checks";
export {
  HARNESS_RUNNER_LOCK_KEY,
  MAINTENANCE_DATABASE,
  databaseNameOf,
  isTestDatabaseUrl,
  maintenanceUrlOf,
  resolveTestDatabaseUrl,
  type TestDatabaseUrl,
} from "./test-database";
export { MUTATION_JOURNAL_TTL_DAYS, beginMutation, pendingMutations, projectConflictPaths, purgeExpiredMutations, resolveConflict, settleMutation, unresolvedConflicts } from "./tool-mutation";
export { probeDatabase, probeDevelopmentDatabase, type CollectionCount, type DatabaseProbe } from "./app-database-probe";
export { AUTH_SECRET_ENV_KEY, AUTH_SECRET_ENVIRONMENTS, ensureAuthSecret, type AuthSecretEnvironment } from "./auth-secret";
