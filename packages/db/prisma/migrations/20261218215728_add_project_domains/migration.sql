-- CreateEnum
CREATE TYPE "DomainStatus" AS ENUM ('PENDING_VERIFICATION', 'PENDING_DNS', 'ACTIVE');

-- CreateTable
CREATE TABLE "project_domains" (
    "id" VARCHAR(30) NOT NULL,
    "project_id" VARCHAR(30) NOT NULL,
    "hostname" TEXT NOT NULL,
    "status" "DomainStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "dns_records" JSONB NOT NULL DEFAULT '[]',
    "last_error" TEXT,
    "last_checked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_domains_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "uq_project_domains__hostname" ON "project_domains"("hostname");

-- CreateIndex
CREATE INDEX "idx_project_domains__project_id" ON "project_domains"("project_id");

-- AddForeignKey
ALTER TABLE "project_domains" ADD CONSTRAINT "project_domains_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
