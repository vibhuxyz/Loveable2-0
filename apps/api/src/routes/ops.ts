import { OpsOverviewSchema } from "@repo/contracts";
import { Router } from "express";
import { getOpsOverview } from "../ops";

export const opsRouter = Router();

opsRouter.get("/v1/ops", async (req, res) => {
  const overview = await getOpsOverview(req.userId!, new Date());
  res.json(OpsOverviewSchema.parse(overview));
});
