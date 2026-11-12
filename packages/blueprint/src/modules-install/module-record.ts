import { checksumFiles, type ModuleDefinition, type ModuleFile } from "@repo/modules";
import type { ModuleSources } from "@repo/modules/server";
import type { InstalledModule } from "@repo/ui-system/app-config";

export class ModuleInstallError extends Error {
  constructor(reason: string) {
    super(`Cannot install module: ${reason}`);
    this.name = "ModuleInstallError";
  }
}

function coreRelativePath(file: ModuleFile, moduleId: string): string {
  return file.path.slice(`src/modules/${moduleId}/core/`.length);
}

export function installedRecord(definition: ModuleDefinition, sources: ModuleSources): InstalledModule {
  const moduleId = definition.manifest.id;
  return {
    id: moduleId,
    version: definition.manifest.version,
    coreChecksum: checksumFiles(sources.core),
    coreFiles: sources.core.map((file) => coreRelativePath(file, moduleId)).sort(),
  };
}
