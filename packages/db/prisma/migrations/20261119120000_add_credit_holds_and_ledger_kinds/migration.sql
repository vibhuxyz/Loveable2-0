-- AlterTable
ALTER TABLE "BillingEntry" ADD COLUMN     "idempotencyKey" TEXT,
ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'usage',
ALTER COLUMN "jobId" DROP NOT NULL,
ALTER COLUMN "sessionId" DROP NOT NULL,
ALTER COLUMN "fencingToken" DROP NOT NULL,
ALTER COLUMN "sequence" DROP NOT NULL,
ALTER COLUMN "costUsd" SET DEFAULT 0,
ALTER COLUMN "credits" SET DATA TYPE BIGINT;

-- AlterTable
ALTER TABLE "User" ALTER COLUMN "credits" SET DATA TYPE BIGINT;

-- CreateTable
CREATE TABLE "CreditHold" (
    "id" VARCHAR(30) NOT NULL,
    "userId" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "amountCredits" BIGINT NOT NULL,
    "consumedCredits" BIGINT NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'HELD',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "releasedAt" TIMESTAMP(3),

    CONSTRAINT "CreditHold_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CreditHold_jobId_key" ON "CreditHold"("jobId");

-- CreateIndex
CREATE INDEX "idx_credit_holds__user_status" ON "CreditHold"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "uq_billing_entries__idempotency_key" ON "BillingEntry"("idempotencyKey");

-- AddForeignKey
ALTER TABLE "CreditHold" ADD CONSTRAINT "CreditHold_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddCheck
ALTER TABLE "BillingEntry" ADD CONSTRAINT "ck_billing_entries__kind"
  CHECK ("kind" IN ('usage', 'opening_balance', 'signup_grant', 'top_up', 'plan_grant', 'refund', 'adjustment'));

-- AddCheck
ALTER TABLE "BillingEntry" ADD CONSTRAINT "ck_billing_entries__credits_positive" CHECK ("credits" > 0);

-- AddCheck
ALTER TABLE "CreditHold" ADD CONSTRAINT "ck_credit_holds__status" CHECK ("status" IN ('HELD', 'RELEASED'));

-- AddCheck
ALTER TABLE "CreditHold" ADD CONSTRAINT "ck_credit_holds__amounts" CHECK ("amountCredits" >= 0 AND "consumedCredits" >= 0);

-- Backfill: one opening row per user so that ledger grants minus ledger usage equals the balance today.
INSERT INTO "BillingEntry" ("id", "kind", "userId", "credits", "idempotencyKey")
SELECT 'open_' || u."id", 'opening_balance', u."id",
       u."credits" + COALESCE((SELECT SUM(b."credits") FROM "BillingEntry" b WHERE b."userId" = u."id" AND b."kind" = 'usage'), 0),
       'opening:' || u."id"
FROM "User" u
WHERE u."credits" + COALESCE((SELECT SUM(b."credits") FROM "BillingEntry" b WHERE b."userId" = u."id" AND b."kind" = 'usage'), 0) > 0;
