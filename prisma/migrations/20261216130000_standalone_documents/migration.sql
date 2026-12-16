-- CreateTable
CREATE TABLE "StandaloneDocument" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "organizationId" TEXT NOT NULL,
    "type" "TemplateType" NOT NULL,
    "number" TEXT NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL,
    "dueAt" TIMESTAMP(3),
    "currency" TEXT NOT NULL,
    "items" JSONB NOT NULL,
    "payment" JSONB,
    "customerName" TEXT NOT NULL,
    "customerEmail" TEXT,
    "customerPhone" TEXT NOT NULL DEFAULT '',
    "customerCompany" TEXT NOT NULL DEFAULT '',
    "customerAddress" TEXT NOT NULL DEFAULT '',
    "sections" JSONB NOT NULL,
    "globalStyles" JSONB NOT NULL,
    "colorPalette" JSONB,
    "letterhead" JSONB,
    "shareNonce" TEXT NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "StandaloneDocument_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StandaloneDocument_organizationId_createdAt_idx" ON "StandaloneDocument"("organizationId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "StandaloneDocument_organizationId_number_key" ON "StandaloneDocument"("organizationId", "number");

-- AddForeignKey
ALTER TABLE "StandaloneDocument" ADD CONSTRAINT "StandaloneDocument_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
