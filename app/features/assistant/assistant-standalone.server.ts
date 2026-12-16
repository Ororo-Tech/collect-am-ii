import { z } from "zod";

import {
  draftItemInputSchema,
  resolveDraftItems,
} from "./assistant-drafts.server";
import type { AssistantToolContext } from "./assistant-tool";
import { AssistantToolError } from "./assistant-tool";
import type { StandaloneDocumentCard } from "./assistant-types";
import { resolveTemplateChoice } from "./template-choices.server";
import { DOCUMENT_TYPE_NAMES } from "~/features/deals/deal-documents";
import {
  calculateDealTotals,
  MAX_DEAL_ITEMS,
} from "~/features/deals/deal-items";
import { PAYMENT_METHODS } from "~/features/deals/deals-constants";
import { minorUnitsToMajorString } from "~/features/products/products-format";
import {
  createStandaloneDocument,
  STANDALONE_DOCUMENT_TYPES,
} from "~/features/standalone-documents/standalone-documents.server";
import { createStandaloneShareUrl } from "~/features/standalone-documents/standalone-share-link.server";
import { SUPPORTED_CURRENCY_CODES } from "~/features/templates/shared/common-currencies";
import { prisma } from "~/utils/database.server";

z.config({ jitless: true });

const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const standaloneDocumentInputSchema = z.object({
  currency: z.enum(SUPPORTED_CURRENCY_CODES).optional(),
  customerAddress: z.string().trim().max(300).optional(),
  customerEmail: z.string().trim().max(200).optional(),
  customerId: z
    .string()
    .min(1)
    .optional()
    .describe(
      "A customer from find_customers. Leave out and give customerName for someone who isn't a saved customer.",
    ),
  customerName: z.string().trim().min(1).max(120).optional(),
  customerPhone: z.string().trim().max(40).optional(),
  documentDate: dateString
    .optional()
    .describe(
      "YYYY-MM-DD. The day on the document: for a receipt the day it was paid. Defaults to today; past dates are fine.",
    ),
  dueDate: dateString
    .optional()
    .describe(
      "Invoices: when payment is due. Quotes and estimates: valid until.",
    ),
  items: z.array(draftItemInputSchema).min(1).max(MAX_DEAL_ITEMS),
  separateFromExisting: z
    .boolean()
    .optional()
    .describe(
      "Pass true only after the member has confirmed that this is not the same as a sale or document the tool found (possibleDuplicate).",
    ),
  paymentMethod: z
    .enum(PAYMENT_METHODS)
    .optional()
    .describe("Receipts: how the customer paid. Defaults to other."),
  paymentReference: z
    .string()
    .trim()
    .max(200)
    .optional()
    .describe("Receipts: e.g. the transfer reference."),
  templateId: z
    .string()
    .min(1)
    .optional()
    .describe("An id from list_templates' choices for this type."),
  type: z.enum(STANDALONE_DOCUMENT_TYPES),
});

export type StandaloneDocumentToolInput = z.output<
  typeof standaloneDocumentInputSchema
>;

/**
 * Sales and standalone documents for the same customer with the same total,
 * which the member may be about to record a second time.
 */
async function findPossibleDuplicates({
  organizationId,
  customerId,
  customerName,
  currency,
  totalMinor,
}: {
  organizationId: string;
  customerId: string | null;
  customerName: string;
  currency: string;
  totalMinor: number;
}) {
  const [sales, documents] = await Promise.all([
    prisma.dealDocument.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        deal: { select: { id: true, status: true, title: true } },
        number: true,
        status: true,
        type: true,
        versions: { select: { totalMinor: true }, where: { state: "current" } },
      },
      take: 5,
      where: {
        deal: {
          currency,
          organizationId,
          ...(customerId
            ? { customerId }
            : {
                customer: {
                  name: { equals: customerName, mode: "insensitive" },
                },
              }),
        },
        status: { not: "draft" },
        versions: { some: { state: "current", totalMinor } },
      },
    }),
    prisma.standaloneDocument.findMany({
      orderBy: { createdAt: "desc" },
      select: { issuedAt: true, number: true, type: true },
      take: 5,
      where: {
        currency,
        customerName: { equals: customerName, mode: "insensitive" },
        organizationId,
        totalMinor,
      },
    }),
  ]);
  return {
    documents: documents.map((document) => ({
      issuedOn: document.issuedAt.toISOString().slice(0, 10),
      number: document.number,
      type: document.type,
    })),
    sales: sales.map((document) => ({
      dealId: document.deal.id,
      dealStatus: document.deal.status,
      dealTitle: document.deal.title,
      documentNumber: document.number,
      documentStatus: document.status,
      documentType: document.type,
    })),
  };
}

/** Issues a standalone document (no deal, no workflow) and returns its card. */
export async function generateStandaloneDocument(
  input: StandaloneDocumentToolInput,
  { organizationId, userId }: AssistantToolContext,
): Promise<StandaloneDocumentCard> {
  const customer = input.customerId
    ? await prisma.customer.findFirst({
        where: { archivedAt: null, id: input.customerId, organizationId },
      })
    : null;
  if (input.customerId && !customer) {
    throw new AssistantToolError(
      "customerNotFound",
      "There's no active customer with that id. Call find_customers, or give customerName instead.",
    );
  }
  const name = customer?.name ?? input.customerName;
  if (!name) {
    throw new AssistantToolError(
      "customerMissing",
      "Ask who the document is for, then pass customerId or customerName.",
    );
  }
  const dueDate = input.dueDate;
  if (dueDate && input.type === "receipt") {
    throw new AssistantToolError(
      "dueDateNotUsed",
      "Receipts don't have a due date. Leave dueDate out.",
    );
  }
  if (input.paymentMethod && input.type !== "receipt") {
    throw new AssistantToolError(
      "paymentNotUsed",
      "Only receipts record how something was paid. Leave paymentMethod out.",
    );
  }
  const templateId = input.templateId
    ? await resolveTemplateChoice({
        organizationId,
        templateId: input.templateId,
        type: input.type,
      })
    : null;
  const { currency, items } = await resolveDraftItems(
    organizationId,
    input.items,
    input.currency,
  );

  if (!input.separateFromExisting) {
    const matches = await findPossibleDuplicates({
      currency,
      customerId: customer?.id ?? null,
      customerName: name,
      organizationId,
      totalMinor: calculateDealTotals(items).totalMinor,
    });
    if (matches.sales.length > 0 || matches.documents.length > 0) {
      throw new AssistantToolError(
        "possibleDuplicate",
        "This customer already has a sale document or standalone document for the same amount, so this may be recorded twice. Nothing was made. Tell the member what exists and ask: is this for that sale (then use record_payment, resend_document or share_document on it) or a separate document? If they say it's separate, call again with separateFromExisting: true.",
        matches,
      );
    }
  }

  const document = await createStandaloneDocument({
    currency,
    customer: customer
      ? {
          address: customer.billingAddress,
          companyName: customer.companyName,
          email: customer.email,
          name: customer.name,
          phone: customer.phone,
        }
      : {
          address: input.customerAddress,
          email: input.customerEmail || null,
          name,
          phone: input.customerPhone,
        },
    dueAt: dueDate ? new Date(`${dueDate}T12:00:00Z`) : null,
    issuedAt: input.documentDate
      ? new Date(`${input.documentDate}T12:00:00Z`)
      : undefined,
    items,
    organizationId,
    payment:
      input.type === "receipt"
        ? {
            method: input.paymentMethod ?? "other",
            reference: input.paymentReference ?? "",
          }
        : undefined,
    templateId,
    type: input.type,
    userId,
  });

  const shareUrl = createStandaloneShareUrl(document);
  return {
    currency,
    customer: { name },
    documentId: document.id,
    dueDate: document.dueAt?.toISOString().slice(0, 10) ?? null,
    issuedOn: document.issuedAt.toISOString().slice(0, 10),
    label: DOCUMENT_TYPE_NAMES[input.type],
    number: document.number,
    shareUrl,
    total: minorUnitsToMajorString(
      calculateDealTotals(items).totalMinor,
      currency,
    ),
  };
}
