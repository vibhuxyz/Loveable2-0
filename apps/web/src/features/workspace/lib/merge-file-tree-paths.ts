export function mergeFileTreePaths(
  diskPaths: readonly string[],
  touched: Iterable<string>,
): string[] {
  const paths = new Set(diskPaths);
  for (const relPath of touched) {
    if (relPath.length > 0) paths.add(relPath);
  }
  return [...paths];
}
