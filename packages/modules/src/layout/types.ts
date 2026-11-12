import type { AGENT_WRITE_CHANNELS } from "./constants";

export type AppPathLayer =
  | { layer: "module-core"; moduleId: string }
  | { layer: "module-config"; moduleId: string }
  | { layer: "module-extend"; moduleId: string }
  | { layer: "section"; sectionId: string }
  | { layer: "app-config" }
  | { layer: "theme-config" }
  | { layer: "page-config"; pageName: string }
  | { layer: "other" }
  | { layer: "invalid"; reason: string };

export interface EjectedLayers {
  readonly moduleIds: readonly string[];
  readonly sectionIds: readonly string[];
}

export type AgentWriteChannel = (typeof AGENT_WRITE_CHANNELS)[number];

export interface AgentWriteRequest {
  readonly path: string;
  readonly channel: AgentWriteChannel;
  readonly ejected: EjectedLayers;
}

export type AgentWriteDecision =
  | { allowed: true }
  | { allowed: false; reason: string };
