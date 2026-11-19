import { ADMIN_ROLE } from "../constants";

const PROMOTE_SCRIPT = `
const mongoose = (await import("mongoose")).default;
await mongoose.connect(process.env.MONGODB_URI);
const result = await mongoose.connection.collection("users").updateOne(
  { email: process.env.TARGET_EMAIL },
  { $set: { role: process.env.TARGET_ROLE } },
);
await mongoose.disconnect();
process.stdout.write(String(result.matchedCount));
`;

export interface PromoteInput {
  readonly workspaceDir: string;
  readonly email: string;
  readonly projectEnv: Readonly<Record<string, string>>;
}

export async function promoteToAdmin(input: PromoteInput): Promise<{ ok: boolean; detail: string }> {
  const mongoUri = input.projectEnv.MONGODB_URI;
  if (!mongoUri) return { ok: false, detail: "the project has no MONGODB_URI to promote a user with" };
  const child = Bun.spawn(["bun", "-e", PROMOTE_SCRIPT], {
    cwd: input.workspaceDir,
    env: { ...process.env, MONGODB_URI: mongoUri, TARGET_EMAIL: input.email, TARGET_ROLE: ADMIN_ROLE },
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, exitCode] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited]);
  if (exitCode !== 0) return { ok: false, detail: `promotion script failed: ${stderr.trim().slice(0, 300)}` };
  return stdout.trim() === "1" ? { ok: true, detail: "role set to admin" } : { ok: false, detail: `no user matched ${input.email}` };
}
