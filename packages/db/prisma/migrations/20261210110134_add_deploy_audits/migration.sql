CREATE TABLE "deploy_audits" (
    "id" UUID NOT NULL,
    "project_id" VARCHAR(30) NOT NULL,
    "user_id" VARCHAR(30) NOT NULL,
    "commit_sha" TEXT NOT NULL,
    "verdict" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deploy_audits_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ck_deploy_audits__verdict" CHECK ("verdict" IN ('unchecked', 'unknown'))
);

CREATE INDEX "idx_deploy_audits__project_id_created_at" ON "deploy_audits"("project_id", "created_at");

ALTER TABLE "deploy_audits" ADD CONSTRAINT "deploy_audits_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "deploy_audits" ADD CONSTRAINT "deploy_audits_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
