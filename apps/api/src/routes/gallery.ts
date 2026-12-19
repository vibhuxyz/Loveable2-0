import {
  GALLERY_MAX_ITEMS,
  UpdateProjectGalleryRequest,
  type GalleryResponse,
} from "@repo/contracts";
import { prisma } from "@repo/db";
import { Router } from "express";
import { ownedProjectId } from "../ownership";

const GALLERY_CACHE_SECONDS = 60;

export const galleryPublicRouter = Router();
export const galleryOwnerRouter = Router();

galleryPublicRouter.get("/gallery", async (_req, res) => {
  const rows = await prisma.project.findMany({
    where: { isPublic: true, publicUrl: { not: null } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: GALLERY_MAX_ITEMS,
    select: { id: true, name: true, publicUrl: true },
  });
  const items = rows.flatMap((row) =>
    row.publicUrl ? [{ id: row.id, name: row.name, publicUrl: row.publicUrl }] : [],
  );
  const body: GalleryResponse = { items };
  res.set("Cache-Control", `public, max-age=${GALLERY_CACHE_SECONDS}`).json(body);
});

galleryOwnerRouter.put("/project/:id/gallery", async (req, res) => {
  const parsed = UpdateProjectGalleryRequest.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: {
        code: "INVALID_REQUEST",
        message: parsed.error.issues[0]?.message ?? "Invalid gallery settings",
        details: {},
        requestId: "",
      },
    });
  }
  const projectId = await ownedProjectId(req.params.id ?? "", req.userId!);
  if (!projectId) {
    return res.status(404).json({
      error: { code: "NOT_FOUND", message: "Project not found", details: {}, requestId: "" },
    });
  }
  const { isPublic, publicUrl } = parsed.data;
  await prisma.project.update({
    where: { id: projectId },
    data: { isPublic, publicUrl: isPublic ? publicUrl : null },
  });
  res.json({ isPublic, publicUrl: isPublic ? publicUrl : null });
});
