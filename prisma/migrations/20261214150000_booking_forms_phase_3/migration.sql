-- AlterEnum
ALTER TYPE "DealEventVia" ADD VALUE 'form';

-- AlterTable
ALTER TABLE "BookingRequest" ADD COLUMN     "outcomeProblem" TEXT;

-- CreateTable
CREATE TABLE "BookingFormDay" (
    "formId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 0,
    "starts" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "BookingFormDay_pkey" PRIMARY KEY ("formId","day")
);

-- AddForeignKey
ALTER TABLE "BookingFormDay" ADD CONSTRAINT "BookingFormDay_formId_fkey" FOREIGN KEY ("formId") REFERENCES "BookingForm"("sourceId") ON DELETE CASCADE ON UPDATE CASCADE;

