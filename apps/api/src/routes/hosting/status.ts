import { Router } from "express";
import { projectHosting } from "../../hosting";

export const statusRouter = Router();

statusRouter.get("/v1/projects/:id/hosting", async (req, res) => {
  const hosting = await projectHosting(req.params.id, req.userId!, new Date());
  if (!hosting) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Project not found." } });
  res.set("Cache-Control", "private, no-cache");
  res.json(hosting);
});
