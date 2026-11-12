import type { ModuleDefinition } from "../definition";
import type { InstallOrderResult } from "./types";

export interface InstallOrderRequest {
  readonly definitions: readonly ModuleDefinition[];
  readonly requestedId: string;
  readonly installedIds: readonly string[];
}

export function resolveInstallOrder(request: InstallOrderRequest): InstallOrderResult {
  const { definitions, requestedId, installedIds } = request;
  const byId = new Map<string, ModuleDefinition>(definitions.map((definition) => [definition.manifest.id, definition]));
  const installed = new Set(installedIds);
  const order: string[] = [];
  const visiting = new Set<string>();

  function visit(id: string): string | undefined {
    if (installed.has(id) || order.includes(id)) return undefined;
    const definition = byId.get(id);
    if (!definition) return `Unknown module "${id}"`;
    if (visiting.has(id)) return `Module "${id}" requires itself through a cycle`;
    visiting.add(id);
    for (const required of definition.manifest.requires) {
      const problem = visit(required);
      if (problem) return problem;
    }
    visiting.delete(id);
    order.push(id);
    return undefined;
  }

  const problem = visit(requestedId);
  return problem ? { ok: false, reason: problem } : { ok: true, order };
}
