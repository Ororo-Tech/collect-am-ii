import type { FormOutcome } from "./booking-form";
import { bookingDraftLines } from "~/features/assistant/assistant-bookings.server";
import {
  dateOnlyToDate,
  resolveSendDocumentPayload,
} from "~/features/assistant/assistant-drafts.server";
import type { DealEffects } from "~/features/deals/deal-engine.server";
import { startDeal } from "~/features/deals/deal-engine.server";
import { createDealShareUrl } from "~/features/deals/deal-share-link.server";
import { prisma } from "~/utils/database.server";

/**
 * Takes a booking from a built-in form as far as the form says, on its own:
 * a deal with its first document drafted (`draft`), or started and sent to
 * the customer (`startDeal`). It runs as the system, with `via: form` on
 * the deal's events, and acts only on the form's prices and the customer's
 * structured answers, never their free text.
 *
 * When the booking can't go that far (no workflow, nothing priced, an
 * answer no price matched), it waits as a request and says why on the
 * booking, so nobody is left wondering.
 */

/** Why an outcome fell back to a request. */
export const OUTCOME_PROBLEMS = [
  "noWorkflow",
  "noCustomer",
  "notPriced",
  "notFullyPriced",
  "failed",
] as const;
export type OutcomeProblem = (typeof OUTCOME_PROBLEMS)[number];

export type BookingOutcomeResult =
  | { outcome: "request"; problem: OutcomeProblem | null }
  | {
      outcome: "draft" | "startDeal";
      dealId: string;
      /** The deal room, for the thank-you page; only once a document is sent. */
      shareUrl: string | null;
      effects: DealEffects;
    };

async function fallBack(bookingId: string, problem: OutcomeProblem) {
  await prisma.bookingRequest.update({
    data: { outcomeProblem: problem },
    where: { id: bookingId },
  });
  return { outcome: "request" as const, problem };
}

export async function runBookingOutcome({
  bookingId,
  organizationId,
  outcome,
}: {
  bookingId: string;
  organizationId: string;
  outcome: FormOutcome;
}): Promise<BookingOutcomeResult> {
  if (outcome === "request") return { outcome, problem: null };

  const booking = await prisma.bookingRequest.findFirst({
    select: {
      _count: { select: { deals: true } },
      customerId: true,
      id: true,
      source: {
        select: { workflow: { select: { archivedAt: true, id: true } } },
      },
    },
    where: { id: bookingId, organizationId },
  });
  if (!booking) return { outcome: "request", problem: null };
  // Already taken further, by a person or an earlier run.
  if (booking._count.deals > 0) return { outcome: "request", problem: null };

  const workflow = booking.source.workflow;
  if (!workflow || workflow.archivedAt) {
    return await fallBack(booking.id, "noWorkflow");
  }
  if (!booking.customerId) return await fallBack(booking.id, "noCustomer");

  const { pricing, priced, surcharges, caution } = await bookingDraftLines(
    organizationId,
    booking.id,
  );
  if (priced.length === 0) return await fallBack(booking.id, "notPriced");
  // Sending needs the whole price: an answer no rule priced means the
  // business has to look.
  if (outcome === "startDeal" && (pricing?.unmatched.length ?? 0) > 0) {
    return await fallBack(booking.id, "notFullyPriced");
  }

  try {
    const { deal } = await resolveSendDocumentPayload(
      {
        bookingId: booking.id,
        customerId: booking.customerId,
        items: [...priced, ...surcharges, ...caution],
        workflowId: workflow.id,
      },
      organizationId,
    );
    const { result: started, effects } = await startDeal({
      actor: { party: "system", userId: null, via: "form" },
      bookingRequestId: booking.id,
      currency: deal.currency,
      customerId: deal.customerId,
      eventAt: deal.eventAt ? new Date(deal.eventAt) : null,
      firstDocument: {
        delivery: "email",
        dueAt: deal.dueDate ? dateOnlyToDate(deal.dueDate) : null,
        send: outcome === "startDeal",
      },
      items: deal.items,
      organizationId,
      title: deal.title,
      workflowId: deal.workflowId,
    });
    return {
      dealId: started.id,
      effects,
      outcome,
      shareUrl: outcome === "startDeal" ? createDealShareUrl(started) : null,
    };
  } catch (error) {
    console.error("Booking outcome failed", booking.id, error);
    return await fallBack(booking.id, "failed");
  }
}

/** The deal room link for a booking a form already took to a sent deal. */
export async function sentDealShareUrl(bookingId: string) {
  const deal = await prisma.deal.findFirst({
    orderBy: { createdAt: "asc" },
    select: {
      documents: {
        select: { id: true },
        take: 1,
        where: { sentAt: { not: null } },
      },
      id: true,
      shareNonce: true,
      shareRevokedAt: true,
    },
    where: { bookingRequestId: bookingId, status: { not: "cancelled" } },
  });
  if (!deal || deal.shareRevokedAt || deal.documents.length === 0) return null;
  return createDealShareUrl(deal);
}
