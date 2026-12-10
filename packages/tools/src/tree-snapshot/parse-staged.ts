const STAGED_ENTRY = /^\d{6} ([0-9a-f]{40,64}) \d\t([\s\S]+)$/;

export function parseStagedEntries(stdout: string): Map<string, string> {
  const blobs = new Map<string, string>();
  for (const entry of stdout.split("\0")) {
    const match = STAGED_ENTRY.exec(entry);
    const blob = match?.[1];
    const path = match?.[2];
    if (blob && path) blobs.set(path, blob);
  }
  return blobs;
}

export function differingPaths(left: ReadonlyMap<string, string>, right: ReadonlyMap<string, string>): string[] {
  const paths = new Set([...left.keys(), ...right.keys()]);
  return [...paths].filter((path) => left.get(path) !== right.get(path)).sort();
}
