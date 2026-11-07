-- AlterTable
ALTER TABLE "Job" ADD COLUMN     "fencingToken" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "TurnRecord" (
    "id" VARCHAR(30) NOT NULL,
    "jobId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'STARTED',
    "stopReason" TEXT,
    "commitSha" TEXT,
    "verificationPassed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TurnRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BillingEntry" (
    "id" VARCHAR(30) NOT NULL,
    "jobId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "fencingToken" INTEGER NOT NULL,
    "sequence" INTEGER NOT NULL,
    "costUsd" DOUBLE PRECISION NOT NULL,
    "credits" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BillingEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TurnRecord_jobId_key" ON "TurnRecord"("jobId");

-- CreateIndex
CREATE INDEX "TurnRecord_sessionId_idx" ON "TurnRecord"("sessionId");

-- CreateIndex
CREATE INDEX "BillingEntry_userId_idx" ON "BillingEntry"("userId");

-- CreateIndex
CREATE INDEX "BillingEntry_sessionId_idx" ON "BillingEntry"("sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "uq_billing_entries__job_token_sequence" ON "BillingEntry"("jobId", "fencingToken", "sequence");

-- AddForeignKey
ALTER TABLE "TurnRecord" ADD CONSTRAINT "TurnRecord_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BillingEntry" ADD CONSTRAINT "BillingEntry_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;
