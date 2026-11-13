export { AGENT_WRITE_CHANNELS, APP_CONFIG_PATH, MODULE_PROJECT_MARKER_PATH } from "./constants";
export { NOTHING_EJECTED } from "./ejected";
export { classifyAppPath } from "./classify-app-path";
export { decideAgentWrite, isLockedPath } from "./decide-agent-write";
export type {
  AgentWriteChannel,
  AgentWriteDecision,
  AgentWriteRequest,
  AppPathLayer,
  EjectedLayers,
} from "./types";
