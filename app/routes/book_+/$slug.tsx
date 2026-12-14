import { createId } from "@paralleldrive/cuid2";
import {
  MaxFileSizeExceededError,
  parseFormData,
} from "@remix-run/form-data-parser";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { data, redirect, useFetcher } from "react-router";
import { HoneypotInputs } from "remix-utils/honeypot/react";

import type { Route } from "./+types/$slug";
import {
  answerFieldName,
  MAX_FILE_BYTES,
  todayInLagos,
} from "~/features/bookings/booking-form";
import {
  brandOf,
  currentBookingFormSlug,
  retrievePublicBookingForm,
  submitBookingForm,
} from "~/features/bookings/booking-form.server";
import {
  runBookingOutcome,
  sentDealShareUrl,
} from "~/features/bookings/booking-form-outcome.server";
import { recordFormVisit } from "~/features/bookings/booking-form-stats.server";
import { notifyNewBooking } from "~/features/bookings/booking-notifications.server";
import { sendBookingReceivedEmail } from "~/features/bookings/booking-received-email.server";
import {
  BookingFormThanks,
  BookingFormView,
} from "~/features/bookings/components/booking-form-view";
import { deliverDealEffects } from "~/features/deals/deal-emails.server";
import { googleFontsUrl } from "~/features/documents/letterhead";
import { getInstance } from "~/features/localization/i18next-middleware.server";
import { checkHoneypot } from "~/utils/honeypot.server";
import {
  badRequest,
  notFound,
  tooManyRequests,
} from "~/utils/http-responses.server";
import { consumeRateLimit, getClientIp } from "~/utils/rate-limit.server";
import { uploadPrivateFile } from "~/utils/storage.server";

/** Submissions one visitor may send to one form in ten minutes. */
const SUBMIT_LIMIT = 8;
/** Starts one visitor may count for one form in ten minutes. */
const START_LIMIT = 3;
/** The query that marks a request as "the customer started answering". */
export const STARTED_QUERY = "started";

export async function loader({ params, context }: Route.LoaderArgs) {
  const i18n = getInstance(context);
  const form = await retrievePublicBookingForm(params.slug);
  if (!form) {
    // A form whose address changed still answers at its old one.
    const current = await currentBookingFormSlug(params.slug);
    if (current) throw redirect(`/book/${current}`, 301);
    throw notFound();
  }
  const brand = brandOf(form.letterhead);
  const contact = [form.letterhead.phone, form.letterhead.email]
    .filter(Boolean)
    .join(" · ");
  const pageTitle = i18n.t("bookings:publicForm.pageTitle", {
    business: brand.name,
    title: form.title,
  });
  if (form.status !== "open") {
    return data({
      brand,
      contact,
      pageTitle,
      status: form.status,
      title: form.title,
    });
  }
  // Counted, never in the way of the page.
  recordFormVisit({ formId: form.formId, kind: "views" }).catch((error) =>
    console.error("Failed to count a form view", form.formId, error),
  );
  return data({
    brand,
    contact,
    content: form.content,
    pageTitle,
    prices: form.prices,
    status: form.status,
    title: form.title,
    today: todayInLagos(),
    unavailableDays: form.unavailableDays,
    versionId: form.versionId,
  });
}

export async function action({ request, params, context }: Route.ActionArgs) {
  const i18n = getInstance(context);
  // The customer answered their first question: count a start, quietly.
  if (new URL(request.url).searchParams.has(STARTED_QUERY)) {
    const form = await retrievePublicBookingForm(params.slug);
    if (
      form?.status === "open" &&
      consumeRateLimit({
        key: `booking-form-start:${params.slug}:${getClientIp(request)}`,
        limit: START_LIMIT,
        windowMs: 10 * 60 * 1000,
      })
    ) {
      await recordFormVisit({ formId: form.formId, kind: "starts" });
    }
    return data({ status: "started" as const });
  }
  if (
    !consumeRateLimit({
      key: `booking-form:${params.slug}:${getClientIp(request)}`,
      limit: SUBMIT_LIMIT,
      windowMs: 10 * 60 * 1000,
    })
  ) {
    return tooManyRequests({ status: "rateLimited" as const });
  }
  let formData: FormData;
  try {
    formData = await parseFormData(request, { maxFileSize: MAX_FILE_BYTES });
  } catch (error) {
    if (error instanceof MaxFileSizeExceededError) {
      return badRequest({ status: "fileTooLarge" as const });
    }
    throw error;
  }
  await checkHoneypot(
    Object.fromEntries(
      [...formData].filter(([, value]) => typeof value === "string"),
    ),
  );

  const result = await submitBookingForm({
    files: (questionId) =>
      formData
        .getAll(answerFieldName(questionId))
        .filter(
          (value): value is File => typeof value !== "string" && value.size > 0,
        ),
    read: (questionId) =>
      formData
        .getAll(answerFieldName(questionId))
        .filter((value): value is string => typeof value === "string"),
    // Kept private: only the business's team can open them, by short links.
    storeFile: (file, { organizationId, sourceId }) =>
      uploadPrivateFile({
        file,
        folder: `CollectAm/booking-files/${organizationId}`,
        publicId: `${sourceId}-${createId()}`,
      }),
    slug: params.slug,
    submissionId:
      String(formData.get("submissionId") ?? "").slice(0, 64) || createId(),
    versionId: String(formData.get("versionId") ?? ""),
  });

  if (result.status === "invalid") {
    return badRequest({
      problems: result.problems,
      status: "invalid" as const,
    });
  }
  if (result.status !== "submitted") {
    return data({ status: result.status });
  }
  const appName = i18n.t("translation:appName");
  if (!result.created) {
    // A double tap or a retry: the same thank-you, and the same deal room.
    return data({
      dealUrl:
        result.outcome === "startDeal"
          ? await sentDealShareUrl(result.bookingId)
          : null,
      status: "submitted" as const,
    });
  }

  // As far as the form says: a request, a drafted deal, or a sent one.
  const outcome = await runBookingOutcome({
    bookingId: result.bookingId,
    organizationId: result.organizationId,
    outcome: result.outcome,
  });
  if (outcome.outcome !== "request") {
    try {
      await deliverDealEffects(outcome.effects, { appName });
    } catch (error) {
      console.error("Failed to send the deal's email", outcome.dealId, error);
    }
  }
  try {
    await notifyNewBooking({ appName, bookingId: result.bookingId });
  } catch (error) {
    console.error("Failed to notify about booking", result.bookingId, error);
  }
  // A sent document is its own email; otherwise say it arrived.
  if (outcome.outcome !== "startDeal") {
    try {
      await sendBookingReceivedEmail({
        appName,
        bookingId: result.bookingId,
      });
    } catch (error) {
      console.error("Failed to email the customer", result.bookingId, error);
    }
  }
  return data({
    dealUrl: outcome.outcome === "startDeal" ? outcome.shareUrl : null,
    status: "submitted" as const,
  });
}

export const meta: Route.MetaFunction = ({ loaderData }) => [
  { title: loaderData?.pageTitle },
];

function Page({ font, children }: { font: string; children: React.ReactNode }) {
  return (
    <main className="min-h-dvh bg-neutral-100 px-4 py-6 sm:py-10">
      <link href={googleFontsUrl([font])} rel="stylesheet" />
      <div className="mx-auto w-full max-w-lg">{children}</div>
    </main>
  );
}

export default function BookingFormPage({
  loaderData,
  params,
}: Route.ComponentProps) {
  const { t } = useTranslation("bookings", { keyPrefix: "publicForm" });
  const fetcher = useFetcher<typeof action>();
  const startFetcher = useFetcher<typeof action>();
  const [submissionId] = useState(() => createId());
  const storageKey =
    "versionId" in loaderData
      ? `booking-form:${params.slug}:${loaderData.versionId}`
      : undefined;
  const sent = fetcher.data?.status === "submitted";

  useEffect(() => {
    if (!sent || !storageKey) return;
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // Nothing to clear when storage is blocked.
    }
  }, [sent, storageKey]);

  const { brand } = loaderData;

  if (!("content" in loaderData)) {
    return (
      <Page font={brand.bodyFont}>
        <BookingFormThanks
          brand={brand}
          message={[
            loaderData.status === "paused"
              ? t("pausedBody", { business: brand.name })
              : loaderData.status === "closed"
                ? t("closedBody", { business: brand.name })
                : t("unpublishedBody", { business: brand.name }),
            loaderData.contact
              ? t("contact", { contact: loaderData.contact })
              : "",
          ]
            .filter(Boolean)
            .join("\n\n")}
          title={
            loaderData.status === "paused"
              ? t("pausedTitle")
              : loaderData.status === "closed"
                ? t("closedTitle")
                : t("unpublishedTitle")
          }
        />
      </Page>
    );
  }

  if (sent) {
    return (
      <Page font={brand.bodyFont}>
        <BookingFormThanks
          brand={brand}
          dealUrl={
            fetcher.data && "dealUrl" in fetcher.data
              ? fetcher.data.dealUrl
              : null
          }
          message={loaderData.content.thanks}
          title={loaderData.title}
        />
      </Page>
    );
  }

  const outcome = fetcher.data?.status;
  const notice =
    outcome === "rateLimited"
      ? t("rateLimited")
      : outcome === "stale"
        ? t("stale")
        : outcome === "closed"
          ? t("closedNotice")
          : outcome === "fileTooLarge"
            ? t("problems.fileTooLarge")
            : outcome === "invalid"
              ? t("fixAnswers")
              : null;

  return (
    <Page font={brand.bodyFont}>
      {notice ? (
        <p
          className="mb-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-[14px] text-amber-900"
          role="alert"
        >
          {notice}
        </p>
      ) : null}
      <BookingFormView
        brand={brand}
        content={loaderData.content}
        hiddenFields={
          <>
            <input
              name="versionId"
              type="hidden"
              value={loaderData.versionId}
            />
            <input name="submissionId" type="hidden" value={submissionId} />
            <HoneypotInputs />
          </>
        }
        onStart={() =>
          startFetcher.submit(null, {
            action: `/book/${params.slug}?${STARTED_QUERY}`,
            method: "POST",
          })
        }
        onSubmit={(event) => {
          event.preventDefault();
          fetcher.submit(event.currentTarget, {
            encType: "multipart/form-data",
            method: "POST",
          });
        }}
        prices={loaderData.prices}
        problems={
          fetcher.data?.status === "invalid" ? fetcher.data.problems : {}
        }
        storageKey={storageKey}
        submitting={fetcher.state !== "idle"}
        title={loaderData.title}
        today={loaderData.today}
        unavailableDays={loaderData.unavailableDays}
      />
    </Page>
  );
}
