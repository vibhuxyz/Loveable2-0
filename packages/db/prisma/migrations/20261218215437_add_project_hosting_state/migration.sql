-- CreateEnum
CREATE TYPE "HostingState" AS ENUM ('ACTIVE', 'PAUSED_QUOTA');

-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "hosting_state" "HostingState" NOT NULL DEFAULT 'ACTIVE';
