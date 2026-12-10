CREATE TABLE "project_handoffs" (
    "id" UUID NOT NULL,
    "project_id" VARCHAR(30) NOT NULL,
    "session_id" VARCHAR(30),
    "job_id" VARCHAR(30),
    "source" TEXT NOT NULL,
    "verdict" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_handoffs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ck_project_handoffs__source" CHECK ("source" IN ('agent', 'legacy-file')),
    CONSTRAINT "ck_project_handoffs__verdict" CHECK ("verdict" IN ('legacy', 'verified', 'unchecked', 'failed', 'blocked'))
);

CREATE UNIQUE INDEX "uq_project_handoffs__job_id" ON "project_handoffs"("job_id");

CREATE INDEX "idx_project_handoffs__project_id_created_at" ON "project_handoffs"("project_id", "created_at");

ALTER TABLE "project_handoffs" ADD CONSTRAINT "project_handoffs_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
