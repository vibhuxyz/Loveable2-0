import type { Runtime } from "../runtime";

export interface ExclusiveRuntime extends Runtime {
  exclusive<T>(work: () => Promise<T>): Promise<T>;
}

function isExclusiveRuntime(runtime: Runtime): runtime is ExclusiveRuntime {
  return "exclusive" in runtime && typeof runtime.exclusive === "function";
}

export function runExclusive<T>(runtime: Runtime, work: () => Promise<T>): Promise<T> {
  return isExclusiveRuntime(runtime) ? runtime.exclusive(work) : work();
}
