export type FileVersion = { readonly kind: "absent" } | { readonly kind: "sha256"; readonly sha256: string };

export type WriteIfMatchResult =
  | { readonly kind: "written"; readonly sha256: string }
  | { readonly kind: "conflict"; readonly current: FileVersion };

export interface FileVersionTracker {
  seen(path: string): FileVersion | undefined;
  record(path: string, version: FileVersion): void;
}

export const ABSENT: FileVersion = { kind: "absent" };
