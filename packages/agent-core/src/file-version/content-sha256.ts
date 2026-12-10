import { createHash } from "node:crypto";
import { ABSENT, type FileVersion } from "./types";

export function contentSha256(content: string): string {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

export function versionOf(content: string | undefined): FileVersion {
  return content === undefined ? ABSENT : { kind: "sha256", sha256: contentSha256(content) };
}

export function sameVersion(left: FileVersion, right: FileVersion): boolean {
  if (left.kind === "absent" || right.kind === "absent") return left.kind === right.kind;
  return left.sha256 === right.sha256;
}

export function describeVersion(version: FileVersion): string {
  return version.kind === "absent" ? "absent" : version.sha256;
}
