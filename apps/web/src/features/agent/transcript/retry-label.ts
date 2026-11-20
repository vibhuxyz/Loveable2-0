const VERIFICATION_PREFIX = "Verification failed, retrying:";

export function retryLabel(content: string): string {
  if (!content.startsWith(VERIFICATION_PREFIX)) return "An automated check asked for a fix";
  const issues = content.slice(VERIFICATION_PREFIX.length).split("\n").filter((line) => line.trim().length > 0);
  return `Checks found ${issues.length} ${issues.length === 1 ? "issue" : "issues"}: the agent is fixing them`;
}
