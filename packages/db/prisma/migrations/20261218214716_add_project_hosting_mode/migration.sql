-- CreateEnum
CREATE TYPE "HostingMode" AS ENUM ('PLATFORM', 'BYO');

-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "hosting_mode" "HostingMode" NOT NULL DEFAULT 'PLATFORM';

-- Backfill: projects already deployed to a user's own Vercel account keep deploying there
UPDATE "Project" SET "hosting_mode" = 'BYO' WHERE "vercelProjectId" IS NOT NULL;
