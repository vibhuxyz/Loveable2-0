ALTER TABLE "TurnRecord" ADD COLUMN     "merge_intent" JSONB,
ADD COLUMN     "merge_sha" TEXT,
ADD COLUMN     "merged_at" TIMESTAMPTZ(3),
ADD COLUMN     "project_id" VARCHAR(30),
ADD COLUMN     "verdict" TEXT NOT NULL DEFAULT 'legacy',
ADD COLUMN     "verdict_reason" TEXT,
ADD COLUMN     "verified_tree_hash" TEXT;

ALTER TABLE "TurnRecord" ADD CONSTRAINT "ck_turn_record__verdict"
  CHECK ("verdict" IN ('legacy', 'verified', 'unchecked', 'failed', 'blocked'));

CREATE INDEX "idx_turn_record__project_id_verdict_merged_at" ON "TurnRecord"("project_id", "verdict", "merged_at");

CREATE INDEX "idx_turn_record__merge_sha" ON "TurnRecord"("merge_sha");

CREATE INDEX "idx_turn_record__commit_sha" ON "TurnRecord"("commitSha");

ALTER TABLE "TurnRecord" ADD CONSTRAINT "TurnRecord_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
