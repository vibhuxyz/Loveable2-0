const activeTemps = new Set<string>();

export function trackActiveTemp(tempPath: string): () => void {
  activeTemps.add(tempPath);
  return () => {
    activeTemps.delete(tempPath);
  };
}

export function isActiveTemp(tempPath: string): boolean {
  return activeTemps.has(tempPath);
}
