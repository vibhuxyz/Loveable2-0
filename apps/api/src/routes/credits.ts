import { randomUUID } from "node:crypto";
import { requireAuth } from "@repo/auth";
import { AddCreditsRequest, INR_REFERENCE, PLAN_CATALOG, PLAN_IDS, UpgradePlanRequest } from "@repo/contracts";
import { creditsAsNumber, grantCredits, prisma, spendableCredits } from "@repo/db";
import { Router } from "express";
import { upgradePlan } from "../billing";
import { log } from "../log";

export const creditsRouter = Router();

const IDEMPOTENCY_HEADER = "idempotency-key";
const MAX_IDEMPOTENCY_KEY_LENGTH = 128;

function isDevOnlyBlocked(): boolean {
  return process.env.NODE_ENV === "production";
}

function idempotencyKeyOf(header: string | string[] | undefined): string {
  const value = Array.isArray(header) ? header[0] : header;
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 && trimmed.length <= MAX_IDEMPOTENCY_KEY_LENGTH ? trimmed : randomUUID();
}

const items = PLAN_IDS.map((id) => ({ id, ...PLAN_CATALOG[id] }));

creditsRouter.get("/v1/plans", (_req, res) => {
  res.set("Cache-Control", "public, max-age=3600");
  res.json({ items, inrReference: INR_REFERENCE });
});

creditsRouter.get("/user/credits", requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.userId! },
    select: { credits: true, plan: true },
  });
  if (!user) return res.status(401).json({ error: "unauthorized" });
  const spendable = await spendableCredits(req.userId!);
  res.json({ credits: creditsAsNumber(user.credits), spendableCredits: spendable, plan: user.plan });
});

creditsRouter.post("/user/credits/add", requireAuth, async (req, res) => {
  if (isDevOnlyBlocked()) {
    return res.status(404).json({ error: "not found" });
  }
  const parsed = AddCreditsRequest.safeParse(req.body);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Invalid amount.";
    return res.status(400).json({ error: { code: "INVALID_AMOUNT", message } });
  }
  const userId = req.userId!;
  const result = await grantCredits({
    userId,
    kind: "top_up",
    credits: parsed.data.amount,
    idempotencyKey: `top_up:${userId}:${idempotencyKeyOf(req.headers[IDEMPOTENCY_HEADER])}`,
  });
  if (result.kind === "rejected") {
    return res.status(400).json({ error: { code: "INVALID_AMOUNT", message: result.reason } });
  }
  log.info("User added credits", { userId, amountAdded: parsed.data.amount, newBalance: result.creditsAfter, isRepeat: result.kind === "duplicate" });
  res.json({ ok: true, credits: result.creditsAfter });
});

creditsRouter.post("/user/plan", requireAuth, async (req, res) => {
  if (isDevOnlyBlocked()) {
    return res.status(404).json({ error: "not found" });
  }
  const parsed = UpgradePlanRequest.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid plan or credit amount." });
  }
  const userId = req.userId!;
  const result = await upgradePlan({
    userId,
    ...parsed.data,
    idempotencyKey: `plan_grant:${userId}:${idempotencyKeyOf(req.headers[IDEMPOTENCY_HEADER])}`,
  });
  if (!result.ok) {
    return result.code === "USER_NOT_FOUND"
      ? res.status(401).json({ error: "unauthorized" })
      : res.status(422).json({ error: "You are already on a higher plan." });
  }
  log.info("User upgraded plan", { userId, plan: result.plan, creditsAddedUsd: parsed.data.creditsUsd });
  res.json({ ok: true, plan: result.plan, credits: result.credits });
});
