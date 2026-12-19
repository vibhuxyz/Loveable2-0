import { classifyAppPath } from "./classify-app-path";
import type {
  AgentWriteChannel,
  AgentWriteDecision,
  AgentWriteRequest,
  AppPathLayer,
  EjectedLayers,
} from "./types";

type WriteAccess = "locked" | "settings" | "code";

function isListed(ids: readonly string[], id: string): boolean {
  return ids.some((listed) => listed.toLowerCase() === id);
}

function accessOf(layer: AppPathLayer, ejected: EjectedLayers): WriteAccess {
  switch (layer.layer) {
    case "invalid":
      return "locked";
    case "module-core":
      return isListed(ejected.moduleIds, layer.moduleId) ? "code" : "locked";
    case "section":
      return isListed(ejected.sectionIds, layer.sectionId) ? "code" : "locked";
    case "module-config":
    case "app-config":
    case "theme-config":
    case "page-config":
      return "settings";
    case "module-extend":
    case "other":
      return "code";
    default: {
      const unhandled: never = layer;
      throw new Error(`Unhandled path layer ${JSON.stringify(unhandled)}`);
    }
  }
}

function lockedReason(path: string, layer: AppPathLayer): string {
  if (layer.layer === "invalid") return `Cannot write "${path}": path ${layer.reason}`;
  return `Cannot write "${path}": it is locked prebuilt code; Loveable2.0 updates it by version, or eject it first`;
}

function deny(reason: string): AgentWriteDecision {
  return { allowed: false, reason };
}

function decideByAccess(
  access: WriteAccess,
  channel: AgentWriteChannel,
  path: string,
): AgentWriteDecision {
  if (access === "settings" && channel === "update-config") return { allowed: true };
  if (access === "code" && channel === "file-tool") return { allowed: true };
  if (access === "settings") {
    return deny(`Cannot write "${path}": settings files change only through update_config`);
  }
  return deny(`Cannot write "${path}": it is not a settings file, so update_config does not apply`);
}

export function isLockedPath(path: string, ejected: EjectedLayers): boolean {
  return accessOf(classifyAppPath(path), ejected) === "locked";
}

export function decideAgentWrite({ path, channel, ejected }: AgentWriteRequest): AgentWriteDecision {
  const layer = classifyAppPath(path);
  const access = accessOf(layer, ejected);
  if (access === "locked") return deny(lockedReason(path, layer));
  return decideByAccess(access, channel, path);
}
