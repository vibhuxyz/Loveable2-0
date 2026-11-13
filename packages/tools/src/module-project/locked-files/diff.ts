export type LockedSnapshot = ReadonlyMap<string, string>;

export interface LockedFileChanges {
  readonly changed: readonly string[];
  readonly added: readonly string[];
  readonly removed: readonly string[];
}

export function diffLockedSnapshots(before: LockedSnapshot, after: LockedSnapshot): LockedFileChanges {
  const changed = [...before].filter(([path, content]) => after.has(path) && after.get(path) !== content).map(([path]) => path);
  const added = [...after.keys()].filter((path) => !before.has(path));
  const removed = [...before.keys()].filter((path) => !after.has(path));
  return { changed: changed.sort(), added: added.sort(), removed: removed.sort() };
}

export function hasLockedFileChanges(changes: LockedFileChanges): boolean {
  return changes.changed.length + changes.added.length + changes.removed.length > 0;
}
