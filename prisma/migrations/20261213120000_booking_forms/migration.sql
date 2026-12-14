-- AlterEnum
ALTER TYPE "BookingSourceKind" ADD VALUE 'native';

-- AlterTable
ALTER TABLE "BookingRequest" ADD COLUMN     "formVersionId" TEXT;

-- CreateTable
CREATE TABLE "BookingForm" (
    "sourceId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "slug" TEXT NOT NULL,
    "draft" JSONB NOT NULL,
    "publishedVersionId" TEXT,

    CONSTRAINT "BookingForm_pkey" PRIMARY KEY ("sourceId")
);

-- CreateTable
CREATE TABLE "BookingFormVersion" (
    "id" TEXT NOT NULL,
    "formId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "content" JSONB NOT NULL,
    "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedById" TEXT,

    CONSTRAINT "BookingFormVersion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BookingForm_slug_key" ON "BookingForm"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "BookingForm_publishedVersionId_key" ON "BookingForm"("publishedVersionId");

-- CreateIndex
CREATE UNIQUE INDEX "BookingFormVersion_formId_version_key" ON "BookingFormVersion"("formId", "version");

-- AddForeignKey
ALTER TABLE "BookingForm" ADD CONSTRAINT "BookingForm_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "BookingSource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingForm" ADD CONSTRAINT "BookingForm_publishedVersionId_fkey" FOREIGN KEY ("publishedVersionId") REFERENCES "BookingFormVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingFormVersion" ADD CONSTRAINT "BookingFormVersion_formId_fkey" FOREIGN KEY ("formId") REFERENCES "BookingForm"("sourceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingRequest" ADD CONSTRAINT "BookingRequest_formVersionId_fkey" FOREIGN KEY ("formVersionId") REFERENCES "BookingFormVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

