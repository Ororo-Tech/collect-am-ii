-- AlterTable
ALTER TABLE "StandaloneDocument" ADD COLUMN "totalMinor" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "StandaloneDocument" ALTER COLUMN "totalMinor" DROP DEFAULT;
