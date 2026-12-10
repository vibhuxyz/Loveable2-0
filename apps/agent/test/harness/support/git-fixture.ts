import { mkdir } from "node:fs/promises";
import path from "node:path";

export const REPO_ROOT = path.resolve(import.meta.dir, "../../../../..");
const TEMPLATE = "templates/nextjs-fullstack";

export async function run(argv: string[], cwd: string): Promise<string> {
  const child = Bun.spawn(argv, { cwd, stdout: "pipe", stderr: "pipe" });
  const [code, stdout, stderr] = await Promise.all([child.exited, new Response(child.stdout).text(), new Response(child.stderr).text()]);
  if (code !== 0) throw new Error(`${argv.join(" ")} failed in ${cwd}: ${stderr.trim()}`);
  return stdout.trim();
}

export function git(dir: string, ...args: string[]): Promise<string> {
  return run(["git", ...args], dir);
}

export async function initRepo(dir: string): Promise<void> {
  await mkdir(dir, { recursive: true });
  await git(dir, "init", "-q", "-b", "main");
  await git(dir, "config", "user.email", "harness@example.com");
  await git(dir, "config", "user.name", "harness");
}

export async function commitAll(dir: string, message: string): Promise<string> {
  await git(dir, "add", "-A");
  await git(dir, "commit", "-q", "--allow-empty", "-m", message);
  return git(dir, "rev-parse", "HEAD");
}

export function treeOf(dir: string, rev = "HEAD"): Promise<string> {
  return git(dir, "rev-parse", `${rev}^{tree}`);
}

export async function writeFiles(dir: string, files: Readonly<Record<string, string>>): Promise<void> {
  await Promise.all(Object.entries(files).map(([relative, content]) => Bun.write(path.join(dir, relative), content)));
}

export async function createTemplateApp(dir: string, files: Readonly<Record<string, string>> = {}): Promise<string> {
  await initRepo(dir);
  const archive = Bun.spawn(["git", "archive", `HEAD:${TEMPLATE}`], { cwd: REPO_ROOT, stdout: "pipe" });
  const extract = Bun.spawn(["tar", "-x", "-C", dir], { stdin: archive.stdout });
  if ((await extract.exited) !== 0 || (await archive.exited) !== 0) throw new Error(`could not copy ${TEMPLATE} into ${dir}`);
  await writeFiles(dir, files);
  return commitAll(dir, "template");
}

export async function addSessionWorktree(repoDir: string, worktreeDir: string, branch: string): Promise<void> {
  await git(repoDir, "worktree", "add", "-q", "-b", branch, worktreeDir, "main");
}
