ALTER TABLE "tool_mutations" ADD COLUMN "resolved_at" TIMESTAMPTZ(3),
ADD COLUMN "resolved_sha256" TEXT;

ALTER TABLE "tool_mutations" DROP CONSTRAINT "ck_tool_mutations__status";
ALTER TABLE "tool_mutations" ADD CONSTRAINT "ck_tool_mutations__status" CHECK ("status" IN ('pending', 'applied', 'abandoned', 'conflicted', 'resolved'));
ALTER TABLE "tool_mutations" ADD CONSTRAINT "ck_tool_mutations__resolution" CHECK (("status" = 'resolved') = ("resolved_at" IS NOT NULL AND "resolved_sha256" IS NOT NULL));
