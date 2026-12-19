-- CreateTable
CREATE TABLE "project_usage_daily" (
    "id" VARCHAR(30) NOT NULL,
    "project_id" VARCHAR(30) NOT NULL,
    "day" DATE NOT NULL,
    "page_views" BIGINT NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_usage_daily_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usage_ingest_batches" (
    "id" VARCHAR(30) NOT NULL,
    "body_sha256" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usage_ingest_batches_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "uq_project_usage_daily__project_id_day" ON "project_usage_daily"("project_id", "day");

-- CreateIndex
CREATE UNIQUE INDEX "uq_usage_ingest_batches__body_sha256" ON "usage_ingest_batches"("body_sha256");

-- CreateIndex
CREATE INDEX "idx_usage_ingest_batches__created_at" ON "usage_ingest_batches"("created_at");

-- CreateIndex
CREATE INDEX "idx_projects__vercel_project_id" ON "Project"("vercelProjectId");

-- AddForeignKey
ALTER TABLE "project_usage_daily" ADD CONSTRAINT "project_usage_daily_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
