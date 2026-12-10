import { runGit } from "@repo/tools";
import { renderAttemptDiff } from "./render-attempt-diff";

export async function describeAttemptChanges(worktreeDir: string): Promise<string> {
  const [stat, diff, untracked] = await Promise.all([
    runGit(worktreeDir, ["diff", "HEAD", "--stat"]),
    runGit(worktreeDir, ["diff", "HEAD", "--no-color", "--unified=2"]),
    runGit(worktreeDir, ["ls-files", "--others", "--exclude-standard"]),
  ]);
  if (!stat.ok || !diff.ok || !untracked.ok) return "";
  const newFiles = untracked.stdout.split("\n").filter((path) => path.length > 0);
  return renderAttemptDiff({ stat: stat.stdout, diff: diff.stdout, newFiles });
}
