export interface ModuleFile {
  readonly path: string;
  readonly content: string;
}

export type InstallOrderResult =
  | { ok: true; order: readonly string[] }
  | { ok: false; reason: string };

export type MergeDependenciesResult =
  | { ok: true; source: string; added: readonly string[] }
  | { ok: false; reason: string };
