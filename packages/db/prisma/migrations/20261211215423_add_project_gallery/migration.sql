-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "is_public" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "public_url" TEXT;

-- CreateIndex
CREATE INDEX "idx_projects__is_public_created_at" ON "Project"("is_public", "createdAt");
