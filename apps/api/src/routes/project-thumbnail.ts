import { projectThumbnailPath } from "@repo/workspace";
import { Router } from "express";
import { ownedProjectId } from "../ownership";

export const projectThumbnailRouter = Router();

projectThumbnailRouter.get("/v1/projects/:projectId/thumbnail", async (req, res) => {
  const projectId = await ownedProjectId(req.params.projectId, req.userId!);
  const notFound = () => {
    const header = res.getHeader("x-request-id");
    const requestId = typeof header === "string" ? header : "";
    res.status(404).json({ error: { code: "NOT_FOUND", message: "thumbnail not found", details: {}, requestId } });
  };
  if (!projectId) return notFound();
  res.setHeader("Cache-Control", "private, no-cache");
  res.sendFile(projectThumbnailPath(projectId), { dotfiles: "allow" }, (error) => {
    if (error && !res.headersSent) notFound();
  });
});
