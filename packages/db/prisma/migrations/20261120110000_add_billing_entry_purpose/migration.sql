-- AlterTable
ALTER TABLE "BillingEntry" ADD COLUMN "purpose" TEXT;

-- AddCheck
ALTER TABLE "BillingEntry" ADD CONSTRAINT "ck_billing_entries__purpose"
  CHECK ("purpose" IS NULL OR "purpose" IN ('chat', 'build_task', 'intake_questions', 'intake_reply', 'prompt_enhance', 'plan_preview', 'theme', 'planner', 'handoff'));
