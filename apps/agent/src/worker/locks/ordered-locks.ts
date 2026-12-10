import { AsyncLocalStorage } from "node:async_hooks";
import { LOCK_LEVEL, MERGE_LOCK_TIMEOUT_MS, WORKSPACE_LOCK_TIMEOUT_MS } from "./constants";
import { LockOrderError } from "./errors";
import { TimedMutex } from "./timed-mutex";

type LockName = keyof typeof LOCK_LEVEL;

interface HeldLock {
  readonly name: LockName;
  readonly key: string;
}

const held = new AsyncLocalStorage<readonly HeldLock[]>();
const mutexes: Readonly<Record<LockName, TimedMutex>> = { merge: new TimedMutex("merge"), workspace: new TimedMutex("workspace") };
const TIMEOUT_MS: Readonly<Record<LockName, number>> = { merge: MERGE_LOCK_TIMEOUT_MS, workspace: WORKSPACE_LOCK_TIMEOUT_MS };

function acquire<T>(name: LockName, key: string, work: () => Promise<T>, timeoutMs = TIMEOUT_MS[name]): Promise<T> {
  const current = held.getStore() ?? [];
  if (current.some((lock) => lock.name === name && lock.key === key)) return work();
  const blocking = current.find((lock) => LOCK_LEVEL[lock.name] >= LOCK_LEVEL[name]);
  if (blocking) throw new LockOrderError(name, blocking.name);
  return mutexes[name].run(key, timeoutMs, () => held.run([...current, { name, key }], work));
}

export function withMerge<T>(repoDir: string, work: () => Promise<T>): Promise<T> {
  return acquire("merge", repoDir, work);
}

export function withWorkspace<T>(worktreeDir: string, work: () => Promise<T>, timeoutMs?: number): Promise<T> {
  return acquire("workspace", worktreeDir, work, timeoutMs);
}

export function withMergeThenWorkspace<T>(keys: { repoDir: string; worktreeDir: string }, work: () => Promise<T>): Promise<T> {
  return withMerge(keys.repoDir, () => withWorkspace(keys.worktreeDir, work));
}

export function heldLockKeys(): string[] {
  return (Object.keys(mutexes) as LockName[]).flatMap((name) => mutexes[name].heldKeys().map((key) => `${name}:${key}`));
}
