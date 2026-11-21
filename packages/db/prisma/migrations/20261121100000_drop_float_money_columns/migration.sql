-- AlterTable
ALTER TABLE "Session" DROP COLUMN "cost";

-- AlterTable
ALTER TABLE "Run" DROP COLUMN "budgetUsd",
DROP COLUMN "totalCostUsd";

-- AlterTable
ALTER TABLE "TaskAttempt" DROP COLUMN "costUsd";

-- AlterTable
ALTER TABLE "BillingEntry" DROP COLUMN "costUsd";
