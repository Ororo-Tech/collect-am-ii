-- AlterTable
ALTER TABLE "BookingForm" ADD COLUMN     "availabilityId" TEXT;

-- AlterTable
ALTER TABLE "BookingRequest" ADD COLUMN     "address" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "company" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "endDate" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "endTime" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Deal" ADD COLUMN     "bookingRequestId" TEXT;

-- CreateTable
CREATE TABLE "BookingFormSlug" (
    "slug" TEXT NOT NULL,
    "formId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BookingFormSlug_pkey" PRIMARY KEY ("slug")
);

-- CreateTable
CREATE TABLE "BookingAvailability" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "perDay" INTEGER,
    "blockedDates" TEXT[] DEFAULT ARRAY[]::TEXT[],

    CONSTRAINT "BookingAvailability_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BookingAvailability_organizationId_idx" ON "BookingAvailability"("organizationId");

-- CreateIndex
CREATE INDEX "Deal_bookingRequestId_idx" ON "Deal"("bookingRequestId");

-- AddForeignKey
ALTER TABLE "Deal" ADD CONSTRAINT "Deal_bookingRequestId_fkey" FOREIGN KEY ("bookingRequestId") REFERENCES "BookingRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingForm" ADD CONSTRAINT "BookingForm_availabilityId_fkey" FOREIGN KEY ("availabilityId") REFERENCES "BookingAvailability"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingFormSlug" ADD CONSTRAINT "BookingFormSlug_formId_fkey" FOREIGN KEY ("formId") REFERENCES "BookingForm"("sourceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingAvailability" ADD CONSTRAINT "BookingAvailability_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

