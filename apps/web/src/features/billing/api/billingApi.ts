import type { UpgradePlanRequest } from "@repo/contracts";
import { httpClient } from "@/shared/lib/httpClient";
import {
  addCreditsResponseSchema,
  creditsResponseSchema,
  upgradePlanResponseSchema,
} from "../schemas/billingSchemas";

export const billingApi = {
  getCredits: () =>
    httpClient.get("/user/credits").then(creditsResponseSchema.parse),
  addCredits: (amount: number, idempotencyKey: string) =>
    httpClient
      .post("/user/credits/add", { amount }, undefined, { "Idempotency-Key": idempotencyKey })
      .then(addCreditsResponseSchema.parse),
  upgradePlan: (request: UpgradePlanRequest, idempotencyKey: string) =>
    httpClient
      .post("/user/plan", request, undefined, { "Idempotency-Key": idempotencyKey })
      .then(upgradePlanResponseSchema.parse),
};
