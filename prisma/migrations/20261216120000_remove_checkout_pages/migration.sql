-- Checkout pages are gone. Payments taken on them stay (they're money the
-- business collected), but lose their link to the page; the receipts those
-- pages issued go with them.

-- DropForeignKey
ALTER TABLE "Payment" DROP CONSTRAINT IF EXISTS "Payment_checkoutPageId_fkey";
ALTER TABLE "Receipt" DROP CONSTRAINT IF EXISTS "Receipt_paymentId_fkey";
ALTER TABLE "Receipt" DROP CONSTRAINT IF EXISTS "Receipt_templateId_fkey";
ALTER TABLE "CheckoutPage" DROP CONSTRAINT IF EXISTS "CheckoutPage_organizationId_fkey";
ALTER TABLE "CheckoutPage" DROP CONSTRAINT IF EXISTS "CheckoutPage_receiptTemplateId_fkey";

-- DropIndex
DROP INDEX IF EXISTS "Payment_checkoutPageId_idx";

-- AlterTable
ALTER TABLE "Payment" DROP COLUMN IF EXISTS "checkoutPageId";

-- DropTable
DROP TABLE IF EXISTS "Receipt";
DROP TABLE IF EXISTS "CheckoutPage";
