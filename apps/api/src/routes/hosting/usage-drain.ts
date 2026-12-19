import express, { Router } from "express";
import { ingestDrain, isValidDrainSignature } from "../../hosting";
import { DRAIN_SECRET } from "../../vercel";

export const USAGE_DRAIN_PATH = "/v1/hosting/usage-drain";
const MAX_DRAIN_BODY = "10mb";

export const usageDrainBodyParser = express.raw({ type: () => true, limit: MAX_DRAIN_BODY });

export const usageDrainRouter = Router();

usageDrainRouter.post(USAGE_DRAIN_PATH, async (req, res) => {
  if (!DRAIN_SECRET) {
    return res.status(503).json({ error: { code: "DRAIN_NOT_CONFIGURED", message: "VERCEL_DRAIN_SECRET is not set." } });
  }
  const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  if (!isValidDrainSignature(rawBody, req.header("x-vercel-signature"), DRAIN_SECRET)) {
    return res.status(403).json({ error: { code: "INVALID_SIGNATURE", message: "Drain signature did not match." } });
  }
  const outcome = await ingestDrain(rawBody);
  if (!outcome.ok) return res.status(400).json({ error: { code: "INVALID_DRAIN_BODY", message: outcome.message } });
  res.json({ pageViews: outcome.pageViews, isDuplicate: outcome.isDuplicate });
});
