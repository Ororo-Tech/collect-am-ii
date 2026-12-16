import type Stripe from "stripe";

import { updatePaymentStatusInDatabaseByProviderAndProviderPaymentId } from "./payments-model.server";
import {
  finishDealOnlinePayment,
  upsertDealPaymentFromStripePaymentIntent,
} from "~/features/deals/deal-payments.server";
import { prisma } from "~/utils/database.server";

/**
 * A sale's Stripe payment went through: record it, then move the sale on.
 * Payment intents from anything else are ignored.
 */
export async function handleStripePaymentIntentSucceeded(
  pi: Stripe.PaymentIntent,
): Promise<void> {
  if (pi.metadata?.source !== "deal_payment") return;
  const payment = await upsertDealPaymentFromStripePaymentIntent(pi);
  if (!payment || payment.status === "succeeded") return;
  await updatePaymentStatusInDatabaseByProviderAndProviderPaymentId({
    provider: "stripe",
    providerPaymentId: pi.id,
    status: "succeeded",
  });
  await finishDealOnlinePayment(payment.id);
}

export async function handleStripePaymentIntentFailed(
  pi: Stripe.PaymentIntent,
): Promise<void> {
  const row = await prisma.payment.findUnique({
    where: {
      provider_providerPaymentId: {
        provider: "stripe",
        providerPaymentId: pi.id,
      },
    },
    select: { id: true },
  });
  if (row) {
    await updatePaymentStatusInDatabaseByProviderAndProviderPaymentId({
      provider: "stripe",
      providerPaymentId: pi.id,
      status: "failed",
    });
  }
}

export async function handleStripePaymentIntentCanceled(
  pi: Stripe.PaymentIntent,
): Promise<void> {
  const row = await prisma.payment.findUnique({
    where: {
      provider_providerPaymentId: {
        provider: "stripe",
        providerPaymentId: pi.id,
      },
    },
    select: { id: true },
  });
  if (row) {
    await updatePaymentStatusInDatabaseByProviderAndProviderPaymentId({
      provider: "stripe",
      providerPaymentId: pi.id,
      status: "canceled",
    });
  }
}
