import { Router } from "express";
import { deployRouter } from "./deploy";
import { domainsRouter } from "./domains";
import { statusRouter } from "./status";

export { USAGE_DRAIN_PATH, usageDrainBodyParser, usageDrainRouter } from "./usage-drain";

export const hostingRouter = Router();
hostingRouter.use(deployRouter);
hostingRouter.use(statusRouter);
hostingRouter.use(domainsRouter);
