import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { importLegacyHandoff, latestProjectHandoff, saveAgentHandoff } from "../src/project-handoff";
import { prisma } from "../src/lib/prisma";

describe("project handoff repository", () => {
  let userId = "";
  let projectId = "";
  let sessionId = "";
  let jobId = "";

  beforeAll(async () => {
    const user = await prisma.user.create({ data: { email: `handoff-${Date.now()}@example.com`, hashPassword: "x" } });
    userId = user.id;
    const project = await prisma.project.create({ data: { name: "Handoff", workspacePath: "/tmp/handoff", userId } });
    projectId = project.id;
    sessionId = (await prisma.session.create({ data: { projectId } })).id;
    jobId = (await prisma.job.create({ data: { sessionId, projectId } })).id;
  });

  afterAll(async () => {
    await prisma.user.delete({ where: { id: userId } });
  });

  it("keeps one row per job when a replayed turn saves its handoff again", async () => {
    await saveAgentHandoff({ projectId, sessionId, jobId, verdict: "verified", content: "first" });
    await saveAgentHandoff({ projectId, sessionId, jobId, verdict: "verified", content: "second" });
    expect(await prisma.projectHandoff.count({ where: { projectId } })).toBe(1);
    expect((await latestProjectHandoff(projectId))?.content).toBe("second");
  });

  it("imports a legacy file as its own row and rejects unknown verdicts", async () => {
    await importLegacyHandoff({ projectId, sessionId, content: "# Old PRD" });
    expect(await prisma.projectHandoff.count({ where: { projectId, source: "legacy-file" } })).toBe(1);
    await expect(saveAgentHandoff({ projectId, sessionId, jobId: "other-job", verdict: "nonsense" as "verified", content: "x" })).rejects.toThrow();
  });
});
