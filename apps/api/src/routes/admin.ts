import { ShowcaseItemInput, SiteTemplateInput } from "@repo/contracts";
import { prisma } from "@repo/db";
import { Router, type Response } from "express";
import type { ZodType } from "zod";
import { requireEnv } from "../env";
import { requireAdmin, signSiteUpload } from "../site-content";

export const adminRouter = Router();
adminRouter.use("/admin", requireAdmin);

function sendError(res: Response, status: number, code: string, message: string) {
  return res.status(status).json({ error: { code, message, details: {}, requestId: "" } });
}

function parseBody<T>(schema: ZodType<T>, body: unknown, res: Response): T | null {
  const parsed = schema.safeParse(body);
  if (parsed.success) return parsed.data;
  const issue = parsed.error.issues[0];
  sendError(res, 400, "INVALID_REQUEST", `${issue?.path.join(".") ?? "body"}: ${issue?.message ?? "invalid"}`);
  return null;
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

function isNotFound(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2025";
}

adminRouter.post("/admin/uploads/sign", (_req, res) => {
  const signature = signSiteUpload({
    cloudName: requireEnv("CLOUDINARY_CLOUD_NAME"),
    apiKey: requireEnv("CLOUDINARY_API_KEY"),
    apiSecret: requireEnv("CLOUDINARY_API_SECRET"),
    nowSeconds: Math.floor(Date.now() / 1000),
  });
  res.json(signature);
});

adminRouter.get("/admin/me", (_req, res) => res.json({ isAdmin: true }));

adminRouter.get("/admin/templates", async (_req, res) => {
  const items = await prisma.siteTemplate.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  res.json({ items });
});

adminRouter.post("/admin/templates", async (req, res) => {
  const data = parseBody(SiteTemplateInput, req.body, res);
  if (!data) return;
  try {
    res.status(201).json(await prisma.siteTemplate.create({ data }));
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    sendError(res, 409, "DUPLICATE", `A template with slug "${data.slug}" already exists`);
  }
});

adminRouter.put("/admin/templates/:id", async (req, res) => {
  const data = parseBody(SiteTemplateInput, req.body, res);
  if (!data) return;
  try {
    res.json(await prisma.siteTemplate.update({ where: { id: req.params.id ?? "" }, data }));
  } catch (error) {
    if (isNotFound(error)) return sendError(res, 404, "NOT_FOUND", "Template not found");
    if (!isUniqueViolation(error)) throw error;
    sendError(res, 409, "DUPLICATE", `A template with slug "${data.slug}" already exists`);
  }
});

adminRouter.delete("/admin/templates/:id", async (req, res) => {
  try {
    await prisma.siteTemplate.delete({ where: { id: req.params.id ?? "" } });
    res.status(204).end();
  } catch (error) {
    if (!isNotFound(error)) throw error;
    sendError(res, 404, "NOT_FOUND", "Template not found");
  }
});

adminRouter.get("/admin/showcase", async (_req, res) => {
  const items = await prisma.showcaseItem.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  res.json({ items });
});

adminRouter.post("/admin/showcase", async (req, res) => {
  const data = parseBody(ShowcaseItemInput, req.body, res);
  if (!data) return;
  res.status(201).json(await prisma.showcaseItem.create({ data }));
});

adminRouter.put("/admin/showcase/:id", async (req, res) => {
  const data = parseBody(ShowcaseItemInput, req.body, res);
  if (!data) return;
  try {
    res.json(await prisma.showcaseItem.update({ where: { id: req.params.id ?? "" }, data }));
  } catch (error) {
    if (!isNotFound(error)) throw error;
    sendError(res, 404, "NOT_FOUND", "Showcase item not found");
  }
});

adminRouter.delete("/admin/showcase/:id", async (req, res) => {
  try {
    await prisma.showcaseItem.delete({ where: { id: req.params.id ?? "" } });
    res.status(204).end();
  } catch (error) {
    if (!isNotFound(error)) throw error;
    sendError(res, 404, "NOT_FOUND", "Showcase item not found");
  }
});

adminRouter.get("/admin/gallery", async (_req, res) => {
  const items = await prisma.project.findMany({
    where: { isPublic: true },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 100,
    select: { id: true, name: true, publicUrl: true },
  });
  res.json({ items });
});

adminRouter.delete("/admin/gallery/:id", async (req, res) => {
  try {
    await prisma.project.update({ where: { id: req.params.id ?? "" }, data: { isPublic: false, publicUrl: null } });
    res.status(204).end();
  } catch (error) {
    if (!isNotFound(error)) throw error;
    sendError(res, 404, "NOT_FOUND", "Project not found");
  }
});
