import {
  ExternalLinkIcon,
  MessageCircleIcon,
  SparklesIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { data, href, Link, useFetcher } from "react-router";

import type { Route } from "./+types/$bookingId";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import { askAssistant } from "~/features/assistant/components/ask-assistant";
import { bookingDayIsTaken } from "~/features/bookings/booking-availability.server";
import {
  BOOKING_FIELDS,
  formatBookingDate,
  formatBookingWhen,
  parseAnswers,
} from "~/features/bookings/booking-fields";
import {
  allQuestions,
  parseBookingFormContent,
} from "~/features/bookings/booking-form";
import { OUTCOME_PROBLEMS } from "~/features/bookings/booking-form-outcome.server";
import { quoteBookingRequest } from "~/features/bookings/booking-quote.server";
import { setBookingStatusAction } from "~/features/bookings/bookings-action.server";
import { SET_BOOKING_STATUS_INTENT } from "~/features/bookings/bookings-constants";
import { retrieveBooking } from "~/features/bookings/bookings-model.server";
import { BookingStatusBadge } from "~/features/bookings/components/booking-status-badge";
import { normalizePhone } from "~/features/customers/phone";
import { getInstance } from "~/features/localization/i18next-middleware.server";
import { organizationMembershipContext } from "~/features/organizations/organizations-middleware.server";
import { minorUnitsToMajorString } from "~/features/products/products-format";
import { getPageTitle } from "~/utils/get-page-title.server";
import { notFound } from "~/utils/http-responses.server";
import { getPrivateFileUrl } from "~/utils/storage.server";

export async function loader({ params, context }: Route.LoaderArgs) {
  const { organization, headers } = context.get(organizationMembershipContext);
  const i18n = getInstance(context);
  const booking = await retrieveBooking({
    bookingId: params.bookingId,
    organizationId: organization.id,
  });
  if (!booking) {
    throw notFound();
  }
  const [quote, dayTaken] = await Promise.all([
    quoteBookingRequest({
      bookingId: booking.id,
      organizationId: organization.id,
    }),
    bookingDayIsTaken({
      bookingId: booking.id,
      organizationId: organization.id,
    }),
  ]);
  // Files a built-in form's customer sent: short-lived download links.
  const fileQuestions = new Set(
    booking.formVersion
      ? allQuestions(parseBookingFormContent(booking.formVersion.content))
          .filter((question) => question.type === "file")
          .map((question) => question.id)
      : [],
  );
  const title =
    booking.customerName ||
    booking.phone ||
    booking.email ||
    i18n.t("bookings:bookingPageTitle");

  return data(
    {
      booking: {
        answers: parseAnswers(booking.answers).map((answer) => ({
          ...answer,
          files:
            fileQuestions.has(answer.itemId) && answer.values
              ? answer.values.map((fileId, index) => ({
                  name: answer.answer.split(", ")[index] ?? fileId,
                  url: getPrivateFileUrl(fileId),
                }))
              : null,
        })),
        dayTaken: dayTaken === true,
        deals: booking.deals,
        outcomeProblem: OUTCOME_PROBLEMS.find(
          (problem) => problem === booking.outcomeProblem,
        ),
        customer: booking.customer
          ? { id: booking.customer.id, name: booking.customer.name }
          : null,
        details: {
          address: booking.address,
          company: booking.company,
          endDate: booking.endDate,
          endTime: booking.endTime,
          customerName: booking.customerName,
          email: booking.email ?? "",
          eventDate: booking.eventDate,
          eventTime: booking.eventTime,
          package: booking.packageAnswer,
          phone: booking.phone,
          venue: booking.venue,
        },
        formName: booking.source.name,
        quote: quote
          ? {
              adjustments: quote.adjustments,
              cautionMinor: quote.cautionMinor,
              configured: quote.configured,
              currency: quote.currency,
              lines: quote.lines.map((line) => ({
                name: line.product.name,
                productId: line.productId,
                quantity: line.quantity,
                unit: line.product.unit,
                unitPriceMinor: line.product.unitPriceMinor,
              })),
              unmatched: quote.unmatched,
            }
          : null,
        id: booking.id,
        organizationName: organization.name,
        sourceId: booking.source.id,
        whatsappNumber:
          (
            booking.customer?.phoneNormalized ?? normalizePhone(booking.phone)
          )?.replace("+", "") ?? null,
        respondentEmail: booking.respondentEmail,
        status: booking.status,
        submittedAt: booking.submittedAt.toISOString(),
        workflow: booking.source.workflow,
      },
      breadcrumb: {
        title,
        to: href("/organizations/:organizationSlug/forms/:bookingId", {
          bookingId: booking.id,
          organizationSlug: params.organizationSlug,
        }),
      },
      pageTitle: getPageTitle(i18n.t.bind(i18n), "bookings:bookingPageTitle"),
      title,
    },
    { headers },
  );
}

export async function action(args: Route.ActionArgs) {
  return await setBookingStatusAction(args, args.params.bookingId);
}

export const meta: Route.MetaFunction = ({ loaderData }) => [
  { title: loaderData?.pageTitle },
];

function StatusButton({ status }: { status: "new" | "declined" | "spam" }) {
  const { t } = useTranslation("bookings", { keyPrefix: "detail.actions" });
  const fetcher = useFetcher();
  return (
    <fetcher.Form method="POST">
      <input name="intent" type="hidden" value={SET_BOOKING_STATUS_INTENT} />
      <Button
        disabled={fetcher.state !== "idle"}
        name="status"
        size="sm"
        type="submit"
        value={status}
        variant={status === "new" ? "outline" : "ghost"}
      >
        {t(status)}
      </Button>
    </fetcher.Form>
  );
}

type BookingView = Route.ComponentProps["loaderData"]["booking"];

/**
 * What to do with the booking: draft its first document with the assistant,
 * tell the customer it arrived, or start the deal by hand.
 */
/** What the form's pricing rules make of this booking's answers. */
function PricedLines({
  booking,
  settingsUrl,
}: {
  booking: BookingView;
  settingsUrl: string;
}) {
  const { t, i18n } = useTranslation("bookings", {
    keyPrefix: "detail.priced",
  });
  const quote = booking.quote;
  if (!quote) return null;
  const money = (amountMinor: number) =>
    new Intl.NumberFormat(i18n.language, {
      currency: quote.currency,
      currencyDisplay: "narrowSymbol",
      style: "currency",
    }).format(Number(minorUnitsToMajorString(amountMinor, quote.currency)));

  if (!quote.configured) {
    return (
      <p className="text-muted-foreground text-sm">
        {t("notSetUp")}{" "}
        <Link
          className="font-medium text-foreground hover:underline"
          to={settingsUrl}
        >
          {t("setUp")}
        </Link>
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-2 rounded-lg border p-3 text-sm">
      <p className="font-medium">{t("title")}</p>
      {quote.lines.length === 0 && quote.cautionMinor === null ? (
        <p className="text-muted-foreground">{t("none")}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {quote.lines.map((line) => (
            <li className="flex justify-between gap-3" key={line.productId}>
              <span className="min-w-0">
                {t("line", { name: line.name, quantity: line.quantity })}
              </span>
              <span className="shrink-0 tabular-nums">
                {money(Math.round(line.quantity * line.unitPriceMinor))}
              </span>
            </li>
          ))}
          {quote.adjustments.map((adjustment) => (
            <li className="flex justify-between gap-3" key={adjustment.reason}>
              <span className="min-w-0">
                {t(
                  adjustment.direction === "discount"
                    ? "discount"
                    : "surcharge",
                  { percent: adjustment.percent },
                )}
              </span>
              <span className="shrink-0 tabular-nums">
                {adjustment.direction === "discount" ? "−" : ""}
                {money(adjustment.amountMinor)}
              </span>
            </li>
          ))}
          {quote.cautionMinor !== null ? (
            <li className="flex justify-between gap-3">
              <span>{t("caution")}</span>
              <span className="shrink-0 tabular-nums">
                {money(quote.cautionMinor)}
              </span>
            </li>
          ) : null}
        </ul>
      )}
      {quote.unmatched.map((item) => (
        <p className="text-warning-ink text-xs" key={item.question}>
          {t("unmatched", { answer: item.answer, question: item.question })}
        </p>
      ))}
      <p className="text-muted-foreground text-xs">{t("hint")}</p>
    </div>
  );
}

function NextStepCard({
  booking,
  organizationSlug,
}: {
  booking: BookingView;
  organizationSlug: string;
}) {
  const { t, i18n } = useTranslation("bookings", { keyPrefix: "detail.next" });
  const customerName = booking.customer?.name ?? booking.details.customerName;
  const when = formatBookingWhen(booking.details, i18n.language, t("at"));
  const whatsappText = t("whatsappMessage", {
    business: booking.organizationName,
    name: customerName.split(" ")[0] || customerName,
    when: when ? t("whatsappWhen", { when }) : "",
  });
  const settingsUrl = href(
    "/organizations/:organizationSlug/forms/connected/:sourceId",
    { organizationSlug, sourceId: booking.sourceId },
  );
  const dealQuery = new URLSearchParams({
    bookingId: booking.id,
    ...(booking.customer ? { customerId: booking.customer.id } : {}),
    ...(booking.workflow ? { workflowId: booking.workflow.id } : {}),
  }).toString();
  const newDealUrl = `${href("/organizations/:organizationSlug/sales/new", {
    organizationSlug,
  })}${dealQuery ? `?${dealQuery}` : ""}`;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>
          {booking.workflow ? (
            <>
              {t("follows")}{" "}
              <Link
                className="font-medium text-foreground hover:underline"
                to={href(
                  "/organizations/:organizationSlug/workflows/:workflowId",
                  { organizationSlug, workflowId: booking.workflow.id },
                )}
              >
                {booking.workflow.name}
              </Link>
            </>
          ) : (
            <>
              {t("noWorkflow")}{" "}
              <Link
                className="font-medium text-foreground hover:underline"
                to={settingsUrl}
              >
                {t("chooseWorkflow")}
              </Link>
            </>
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={!booking.customer}
            onClick={() => askAssistant(t("draftPrompt"))}
            type="button"
          >
            <SparklesIcon aria-hidden="true" />
            {t("draft")}
          </Button>
          {booking.whatsappNumber ? (
            <Button asChild variant="outline">
              <a
                href={`https://wa.me/${booking.whatsappNumber}?text=${encodeURIComponent(whatsappText)}`}
                rel="noreferrer"
                target="_blank"
              >
                <MessageCircleIcon aria-hidden="true" />
                {t("whatsapp")}
              </a>
            </Button>
          ) : null}
          <Button asChild variant="ghost">
            <Link to={newDealUrl}>{t("manualDeal")}</Link>
          </Button>
        </div>
        <p className="text-muted-foreground text-sm">
          {booking.customer ? t("draftHint") : t("noCustomer")}
        </p>
        <PricedLines booking={booking} settingsUrl={settingsUrl} />
      </CardContent>
    </Card>
  );
}

export default function BookingRoute({
  loaderData,
  params,
}: Route.ComponentProps) {
  const { t, i18n } = useTranslation("bookings", { keyPrefix: "detail" });
  const { booking, title } = loaderData;
  const organizationSlug = params.organizationSlug;
  const received = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(booking.submittedAt));
  const shown = (field: (typeof BOOKING_FIELDS)[number], value: string) =>
    field === "eventDate" || field === "endDate"
      ? formatBookingDate(value, i18n.language)
      : value;

  return (
    <div className="mx-auto flex w-full max-w-[900px] flex-1 flex-col gap-6 px-4 py-6 lg:px-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-medium text-2xl tracking-tight">{title}</h1>
            <BookingStatusBadge status={booking.status} />
          </div>
          <p className="text-muted-foreground text-sm">
            {t("received", { date: received, form: booking.formName })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {booking.status === "new" || booking.status === "drafted" ? (
            <>
              <StatusButton status="declined" />
              <StatusButton status="spam" />
            </>
          ) : (
            <StatusButton status="new" />
          )}
        </div>
      </header>

      {booking.dayTaken ? (
        <p
          className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-amber-900 text-sm dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"
          role="alert"
        >
          {t("dayTaken")}
        </p>
      ) : null}

      {booking.outcomeProblem && booking.deals.length === 0 ? (
        <p className="rounded-lg border bg-muted/50 px-4 py-3 text-sm">
          {t(`outcomeProblem.${booking.outcomeProblem}`)}
        </p>
      ) : null}

      {booking.deals.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>{t("deals.title")}</CardTitle>
            <CardDescription>{t("deals.description")}</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col divide-y">
              {booking.deals.map((deal) => (
                <li
                  className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
                  key={deal.id}
                >
                  <Link
                    className="font-medium hover:underline"
                    to={href("/organizations/:organizationSlug/sales/:dealId", {
                      dealId: deal.id,
                      organizationSlug,
                    })}
                  >
                    {deal.title}
                  </Link>
                  <Badge variant="outline">
                    {t(`deals.status.${deal.status}`)}
                  </Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : (
        <NextStepCard booking={booking} organizationSlug={organizationSlug} />
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
        <Card>
          <CardHeader>
            <CardTitle>{t("details")}</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-x-6 gap-y-3">
              {BOOKING_FIELDS.map((field) => {
                const value = booking.details[field];
                if (!value) return null;
                return (
                  <div className="min-w-0" key={field}>
                    <dt className="text-muted-foreground text-xs">
                      {t(`fields.${field}`)}
                    </dt>
                    <dd className="break-words">{shown(field, value)}</dd>
                  </div>
                );
              })}
              {booking.respondentEmail &&
              booking.respondentEmail !== booking.details.email ? (
                <div className="min-w-0">
                  <dt className="text-muted-foreground text-xs">
                    {t("googleEmail")}
                  </dt>
                  <dd className="break-words">{booking.respondentEmail}</dd>
                </div>
              ) : null}
            </dl>
          </CardContent>
        </Card>

        <div className="grid content-start gap-6">
          <Card>
            <CardHeader>
              <CardTitle>{t("customer")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {booking.customer ? (
                <>
                  <p className="font-medium">{booking.customer.name}</p>
                  <Button asChild size="sm" variant="outline">
                    <Link
                      to={href(
                        "/organizations/:organizationSlug/customers/:customerId",
                        { customerId: booking.customer.id, organizationSlug },
                      )}
                    >
                      {t("openCustomer")}
                      <ExternalLinkIcon aria-hidden="true" />
                    </Link>
                  </Button>
                </>
              ) : (
                <p className="text-muted-foreground">{t("noCustomer")}</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("answers")}</CardTitle>
          <CardDescription>{t("answersDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="divide-y">
            {booking.answers.map((answer) => (
              <div
                className="grid gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-4"
                key={answer.itemId}
              >
                <dt className="text-muted-foreground text-sm">
                  {answer.question}
                </dt>
                <dd className="whitespace-pre-wrap break-words text-sm">
                  {answer.files ? (
                    <span className="flex flex-col gap-1">
                      {answer.files.map((file) => (
                        <a
                          className="font-medium underline underline-offset-2"
                          href={file.url}
                          key={file.url}
                          rel="noreferrer"
                          target="_blank"
                        >
                          {file.name}
                        </a>
                      ))}
                    </span>
                  ) : (
                    answer.answer || "—"
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
