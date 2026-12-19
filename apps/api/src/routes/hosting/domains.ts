import { AddDomainRequestSchema } from "@repo/contracts";
import { Router, type Response } from "express";
import { addDomain, listProjectDomains, refreshDomain, removeDomain, type DomainFailure } from "../../hosting";

export const domainsRouter = Router();

function sendFailure(res: Response, failure: DomainFailure): void {
  res.status(failure.status).json({ error: { code: failure.code, message: failure.message } });
}

domainsRouter.get("/v1/projects/:id/domains", async (req, res) => {
  const result = await listProjectDomains({ projectId: req.params.id, userId: req.userId! });
  if (!result.ok) return sendFailure(res, result);
  res.set("Cache-Control", "private, no-cache");
  res.json({ items: result.value });
});

domainsRouter.post("/v1/projects/:id/domains", async (req, res) => {
  const body = AddDomainRequestSchema.safeParse(req.body);
  if (!body.success) {
    return res.status(400).json({ error: { code: "INVALID_BODY", message: "Send { hostname } with the domain to connect." } });
  }
  const result = await addDomain({ projectId: req.params.id, userId: req.userId!, hostname: body.data.hostname, now: new Date() });
  if (!result.ok) return sendFailure(res, result);
  res.status(201).json(result.value);
});

domainsRouter.post("/v1/projects/:id/domains/:hostname/refresh", async (req, res) => {
  const result = await refreshDomain({ projectId: req.params.id, userId: req.userId!, hostname: req.params.hostname, now: new Date() });
  if (!result.ok) return sendFailure(res, result);
  res.json(result.value);
});

domainsRouter.delete("/v1/projects/:id/domains/:hostname", async (req, res) => {
  const result = await removeDomain({ projectId: req.params.id, userId: req.userId!, hostname: req.params.hostname });
  if (!result.ok) return sendFailure(res, result);
  res.status(204).end();
});
