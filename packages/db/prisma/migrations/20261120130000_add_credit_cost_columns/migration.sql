-- AlterTable
ALTER TABLE "Session" ADD COLUMN "costCredits" BIGINT NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Run" ADD COLUMN "budgetCredits" BIGINT NOT NULL DEFAULT 0,
ADD COLUMN "spentCredits" BIGINT NOT NULL DEFAULT 0,
ALTER COLUMN "budgetUsd" SET DEFAULT 0;

-- AlterTable
ALTER TABLE "TaskAttempt" ADD COLUMN "costCredits" BIGINT NOT NULL DEFAULT 0;

-- Backfill: whole credits, rounded up, from the old dollar floats.
UPDATE "Session" SET "costCredits" = CEIL("cost"::numeric * 1000000)::bigint;
UPDATE "Run" SET "budgetCredits" = CEIL("budgetUsd"::numeric * 1000000)::bigint,
                 "spentCredits" = CEIL("totalCostUsd"::numeric * 1000000)::bigint;
UPDATE "TaskAttempt" SET "costCredits" = CEIL("costUsd"::numeric * 1000000)::bigint;

-- AddCheck
ALTER TABLE "Session" ADD CONSTRAINT "ck_sessions__cost_credits" CHECK ("costCredits" >= 0);
ALTER TABLE "Run" ADD CONSTRAINT "ck_runs__credits" CHECK ("budgetCredits" >= 0 AND "spentCredits" >= 0);
ALTER TABLE "TaskAttempt" ADD CONSTRAINT "ck_task_attempts__cost_credits" CHECK ("costCredits" >= 0);
