import type { DealDocumentType } from "~/features/deals/deal-documents";
import {
  formatDocumentNumber,
  paymentMethodName,
} from "~/features/deals/deal-documents";
import type { DealLineItem } from "~/features/deals/deal-items";
import { calculateDealTotals } from "~/features/deals/deal-items";
import {
  buildDocumentGlobalStyles,
  buildDocumentSections,
  lookTemplateOf,
  renderDocumentHtml,
  resolveDocumentTemplate,
} from "~/features/deals/document-mapping.server";
import { parseLetterheadSnapshot } from "~/features/documents/letterhead";
import { documentLookFor } from "~/features/documents/letterhead-render.server";
import type { TemplateSection } from "~/features/templates/shared/types";
import type { Prisma } from "~/generated/client";
import { prisma } from "~/utils/database.server";

export const STANDALONE_DOCUMENT_TYPES = [
  "invoice",
  "receipt",
  "quote",
  "estimate",
] as const satisfies readonly DealDocumentType[];
export type StandaloneDocumentType = (typeof STANDALONE_DOCUMENT_TYPES)[number];

export type StandaloneDocumentInput = {
  organizationId: string;
  userId: string | null;
  type: StandaloneDocumentType;
  customer: {
    name: string;
    email?: string | null;
    phone?: string;
    companyName?: string;
    address?: string;
  };
  currency: string;
  items: DealLineItem[];
  /** Invoices: when payment is due. Quotes and estimates: valid until. */
  dueAt?: Date | null;
  /** The day it was issued, or for a receipt the day it was paid. */
  issuedAt?: Date;
  /** Receipts only. */
  payment?: { method: string; reference: string };
  templateId?: string | null;
};

/** Issues the next number and saves the document as it looks today. */
export async function createStandaloneDocument(input: StandaloneDocumentInput) {
  const { organizationId, type } = input;
  const organization = await prisma.organization.findUniqueOrThrow({
    select: { billingEmail: true, id: true, imageUrl: true, name: true },
    where: { id: organizationId },
  });
  const template = await resolveDocumentTemplate({
    organizationId,
    templateId: input.templateId ?? null,
    type,
  });
  const look = await documentLookFor({
    organization,
    organizationId,
    template: lookTemplateOf(template, type),
  });
  const issuedAt = input.issuedAt ?? new Date();
  const dueAt = type === "receipt" ? null : (input.dueAt ?? null);
  const payment =
    type === "receipt" && input.payment
      ? {
          method: paymentMethodName(input.payment.method),
          reference: input.payment.reference,
        }
      : undefined;

  return await prisma.$transaction(async (tx) => {
    const sequence = await tx.documentSequence.upsert({
      create: { next: 2, organizationId, type },
      update: { next: { increment: 1 } },
      where: { organizationId_type: { organizationId, type } },
    });
    const number = formatDocumentNumber(type, sequence.next - 1);
    const sections = buildDocumentSections({
      content: {
        currency: input.currency,
        dueAt,
        issuedAt,
        items: input.items,
        number,
        payment,
        paymentTermsDays: null,
        totals: calculateDealTotals(input.items),
        type,
      },
      parties: {
        customer: {
          billingAddress: input.customer.address ?? "",
          companyName: input.customer.companyName ?? "",
          email: input.customer.email ?? null,
          name: input.customer.name,
          phone: input.customer.phone ?? "",
          shippingAddress: "",
        },
        organization,
      },
      template,
    });
    return await tx.standaloneDocument.create({
      data: {
        colorPalette: look.colorPalette as Prisma.InputJsonValue,
        createdById: input.userId,
        currency: input.currency,
        customerAddress: input.customer.address ?? "",
        customerCompany: input.customer.companyName ?? "",
        customerEmail: input.customer.email ?? null,
        customerName: input.customer.name,
        customerPhone: input.customer.phone ?? "",
        dueAt,
        globalStyles: buildDocumentGlobalStyles(
          { ...template, globalStyles: look.globalStyles },
          input.currency,
        ) as Prisma.InputJsonValue,
        issuedAt,
        items: input.items as unknown as Prisma.InputJsonValue,
        letterhead: (look.letterhead ?? undefined) as
          | Prisma.InputJsonValue
          | undefined,
        number,
        organizationId,
        payment: payment as Prisma.InputJsonValue | undefined,
        sections: sections as unknown as Prisma.InputJsonValue,
        totalMinor: calculateDealTotals(input.items).totalMinor,
        type,
      },
    });
  });
}

/** The saved document as export HTML; receipts are stamped PAID. */
export function renderStandaloneDocument(document: {
  type: string;
  issuedAt: Date;
  sections: unknown;
  globalStyles: unknown;
  colorPalette: unknown;
  letterhead: unknown;
}) {
  const type = document.type as DealDocumentType;
  return renderDocumentHtml(
    {
      colorPalette: (document.colorPalette as string[] | null) ?? [],
      globalStyles: (document.globalStyles as Record<string, string>) ?? {},
      sections: document.sections as TemplateSection[],
      type,
    },
    "export",
    {
      letterhead: parseLetterheadSnapshot(document.letterhead),
      stamp:
        type === "receipt" ? { date: document.issuedAt, label: "PAID" } : null,
    },
  );
}
