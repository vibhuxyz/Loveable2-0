import { contentSha256, sameVersion, versionOf } from "./content-sha256";
import { KeyedMutex } from "./keyed-mutex";
import type { FileVersion, WriteIfMatchResult } from "./types";

export interface VersionedFileIo {
  readonly readIfExists: (path: string) => Promise<string | undefined>;
  readonly replace: (path: string, content: string) => Promise<void>;
}

export type WriteFileIfMatch = (path: string, content: string, expected: FileVersion) => Promise<WriteIfMatchResult>;

export function compareAndWrite(io: VersionedFileIo, mutex: KeyedMutex = new KeyedMutex()): WriteFileIfMatch {
  return (path, content, expected) =>
    mutex.run(path, async () => {
      const current = versionOf(await io.readIfExists(path));
      if (!sameVersion(current, expected)) return { kind: "conflict", current };
      await io.replace(path, content);
      return { kind: "written", sha256: contentSha256(content) };
    });
}
