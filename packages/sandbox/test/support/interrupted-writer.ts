import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ABSENT, LocalRuntime, contentSha256, type FileVersion, type Runtime } from "@repo/agent-core";
import { LocalSandboxProvider, SandboxRuntime } from "../../src";

const WRITE_BYTES = 64 * 1024 * 1024;
const [mode, workspaceDir, projectId] = process.argv.slice(2);
const TARGET = "big.txt";
const contents = ["a", "b"].map((letter) => letter.repeat(WRITE_BYTES));

async function openRuntime(): Promise<Runtime> {
  if (mode === "local") return new LocalRuntime(projectId ?? "");
  const provider = new LocalSandboxProvider();
  return new SandboxRuntime(await provider.create({ projectId: "interrupted", workspaceDir: workspaceDir ?? "" }));
}

const runtime = await openRuntime();
const targetPath = join(workspaceDir ?? "", TARGET);
let expected: FileVersion = existsSync(targetPath) ? { kind: "sha256", sha256: contentSha256(readFileSync(targetPath, "utf8")) } : ABSENT;
for (let round = 0; ; round += 1) {
  const content = contents[round % contents.length] ?? "";
  const result = await runtime.writeFileIfMatch(TARGET, content, expected);
  if (result.kind === "conflict") throw new Error("unexpected conflict in the interrupted writer");
  expected = { kind: "sha256", sha256: contentSha256(content) };
  if (round === 0) process.stdout.write("ready\n");
}
