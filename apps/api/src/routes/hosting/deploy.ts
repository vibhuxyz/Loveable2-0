import { prisma } from "@repo/db";
import { Router } from "express";
import { DeployBodySchema } from "../../deploy";
import { deployProject, deploymentStatus } from "../../hosting";

export const deployRouter = Router();

const DEPLOY_PROJECT_FIELDS = {
  id: true,
  name: true,
  userId: true,
  templateId: true,
  hostingMode: true,
  vercelProjectId: true,
} as const;

const INVALID_BODY_MESSAGE = 'Deploy body must be { target?: "head" | "last-verified", acknowledgeUnchecked?: boolean }.';

function ownedProject(projectId: string, userId: string) {
  return prisma.project.findFirst({ where: { id: projectId, userId }, select: DEPLOY_PROJECT_FIELDS });
}

deployRouter.post("/project/:id/deploy", async (req, res) => {
  const project = await ownedProject(req.params.id, req.userId!);
  if (!project) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Project not found." } });

  const body = DeployBodySchema.safeParse(req.body ?? {});
  if (!body.success) return res.status(400).json({ error: { code: "INVALID_BODY", message: INVALID_BODY_MESSAGE } });

  const outcome = await deployProject(project, body.data);
  if (!outcome.ok) return res.status(outcome.status).json(outcome.body);
  const { ok: _ok, ...deployment } = outcome;
  res.json(deployment);
});

deployRouter.get("/project/:id/deployment/:deploymentId", async (req, res) => {
  const project = await ownedProject(req.params.id, req.userId!);
  if (!project) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Project not found." } });

  const status = await deploymentStatus(project, req.params.deploymentId);
  if (!status.ok) return res.status(status.status).json(status.body);
  const { ok: _ok, ...deployment } = status;
  res.json(deployment);
});
