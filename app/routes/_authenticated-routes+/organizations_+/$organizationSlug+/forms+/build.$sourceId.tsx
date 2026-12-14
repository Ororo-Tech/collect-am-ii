import type { ShouldRevalidateFunctionArgs } from "react-router";
import { data, href } from "react-router";

import type { Route } from "./+types/build.$sourceId";
import {
  retrieveAvailabilities,
  saveAvailability,
  setFormAvailability,
} from "~/features/bookings/booking-availability.server";
import { todayInLagos } from "~/features/bookings/booking-form";
import {
  bookingFormBrand,
  changeBookingFormSlug,
  discardBookingFormDraft,
  publishBookingForm,
  retrieveBookingFormForBuilder,
  retrieveFormProducts,
  saveBookingFormDraft,
} from "~/features/bookings/booking-form.server";
import {
  bookingFormQrCode,
  whatsAppShareUrl,
} from "~/features/bookings/booking-form-share.server";
import { bookingFormStats } from "~/features/bookings/booking-form-stats.server";
import {
  SAVE_AVAILABILITY_INTENT,
  USE_AVAILABILITY_INTENT,
} from "~/features/bookings/components/booking-form-availability";
import {
  BookingFormBuilder,
  CHANGE_FORM_SLUG_INTENT,
  DISCARD_FORM_DRAFT_INTENT,
  PUBLISH_FORM_INTENT,
  SAVE_FORM_DRAFT_INTENT,
} from "~/features/bookings/components/booking-form-builder";
import { getInstance } from "~/features/localization/i18next-middleware.server";
import { organizationMembershipContext } from "~/features/organizations/organizations-middleware.server";
import { combineHeaders } from "~/utils/combine-headers.server";
import { prisma } from "~/utils/database.server";
import { getPageTitle } from "~/utils/get-page-title.server";
import { badRequest, notFound } from "~/utils/http-responses.server";
import { createToastHeaders } from "~/utils/toast.server";

function appOrigin(request: Request) {
  return (process.env.APP_URL || new URL(request.url).origin).replace(
    /\/$/,
    "",
  );
}

export async function loader({ request, params, context }: Route.LoaderArgs) {
  const { organization, headers } = context.get(organizationMembershipContext);
  const i18n = getInstance(context);
  const found = await retrieveBookingFormForBuilder({
    organizationId: organization.id,
    sourceId: params.sourceId,
  });
  if (!found) {
    throw notFound();
  }
  const publicUrl = `${appOrigin(request)}/book/${found.form.slug}`;
  const [products, { brand }, qrCode, availabilities, workflow, stats] =
    await Promise.all([
      retrieveFormProducts(organization.id),
      bookingFormBrand(organization.id),
      found.published ? bookingFormQrCode(publicUrl) : null,
      retrieveAvailabilities(organization.id),
      found.source.workflowId
        ? prisma.workflow.findFirst({
            select: { id: true },
            where: {
              archivedAt: null,
              id: found.source.workflowId,
              organizationId: organization.id,
            },
          })
        : null,
      found.published ? bookingFormStats({ formId: found.source.id }) : null,
    ]);
  return data(
    {
      availabilities: availabilities.map((availability) => ({
        blockedDates: availability.blockedDates,
        formCount: availability._count.forms,
        id: availability.id,
        name: availability.name,
        perDay: availability.perDay,
      })),
      availabilityId: found.form.availabilityId,
      brand,
      breadcrumb: {
        title: found.source.name,
        to: href("/organizations/:organizationSlug/forms/build/:sourceId", {
          organizationSlug: params.organizationSlug,
          sourceId: found.source.id,
        }),
      },
      draft: found.draft,
      hasWorkflow: Boolean(workflow),
      stats,
      hasUnpublishedChanges: found.hasUnpublishedChanges,
      pageTitle: getPageTitle(i18n.t.bind(i18n), "bookings:builder.pageTitle"),
      products,
      publicUrl,
      qrCode,
      whatsAppUrl: whatsAppShareUrl(`${found.source.name}: ${publicUrl}`),
      published: found.published ? { version: found.published.version } : null,
      slug: found.form.slug,
      title: found.source.name,
      today: todayInLagos(),
    },
    { headers },
  );
}

export async function action({ request, params, context }: Route.ActionArgs) {
  const { organization, headers, user } = context.get(
    organizationMembershipContext,
  );
  const i18n = getInstance(context);
  const formData = await request.formData();
  const intent = String(formData.get("intent") ?? "");
  const owner = { organizationId: organization.id, sourceId: params.sourceId };

  const readContent = () => {
    try {
      return JSON.parse(String(formData.get("content") ?? "null"));
    } catch {
      return null;
    }
  };

  switch (intent) {
    case SAVE_FORM_DRAFT_INTENT: {
      const saved = await saveBookingFormDraft({
        ...owner,
        content: readContent(),
      });
      if (saved === null) throw notFound();
      return saved.ok
        ? data({ intent, ok: true as const }, { headers })
        : badRequest(
            { error: "invalid", intent, ok: false as const },
            { headers },
          );
    }
    case PUBLISH_FORM_INTENT: {
      // Publish exactly what the builder shows, including unsaved edits.
      const content = readContent();
      if (content) {
        const saved = await saveBookingFormDraft({ ...owner, content });
        if (saved === null) throw notFound();
        if (!saved.ok) {
          return badRequest(
            { error: "invalid", intent, ok: false as const },
            { headers },
          );
        }
      }
      const result = await publishBookingForm({ ...owner, userId: user.id });
      if (!result) throw notFound();
      if (result.status === "problems") {
        return badRequest(
          { intent, ok: false as const, problems: result.problems },
          { headers },
        );
      }
      return data(
        { intent, ok: true as const, version: result.version },
        {
          headers: combineHeaders(
            headers,
            await createToastHeaders({
              title: i18n.t("bookings:builder.toasts.published", {
                version: result.version,
              }),
              type: "success",
            }),
          ),
        },
      );
    }
    case DISCARD_FORM_DRAFT_INTENT: {
      const discarded = await discardBookingFormDraft(owner);
      if (!discarded) throw notFound();
      return data(
        { intent, ok: true as const },
        {
          headers: combineHeaders(
            headers,
            await createToastHeaders({
              title: i18n.t("bookings:builder.toasts.discarded"),
              type: "success",
            }),
          ),
        },
      );
    }
    case CHANGE_FORM_SLUG_INTENT: {
      const outcome = await changeBookingFormSlug({
        ...owner,
        slug: String(formData.get("slug") ?? "").trim(),
      });
      if (outcome !== "changed") {
        return badRequest(
          { error: outcome, intent, ok: false as const },
          { headers },
        );
      }
      return data(
        { intent, ok: true as const },
        {
          headers: combineHeaders(
            headers,
            await createToastHeaders({
              title: i18n.t("bookings:builder.toasts.addressChanged"),
              type: "success",
            }),
          ),
        },
      );
    }
    case SAVE_AVAILABILITY_INTENT: {
      const perDay = String(formData.get("perDay") ?? "").trim();
      const perDayNumber = perDay === "" ? null : Number(perDay);
      if (perDayNumber !== null && !Number.isFinite(perDayNumber)) {
        return badRequest(
          { error: "invalid", intent, ok: false as const },
          { headers },
        );
      }
      const availabilityId = await saveAvailability({
        availabilityId: String(formData.get("availabilityId") ?? "") || null,
        blockedDates: formData.getAll("blockedDates").map(String),
        name: String(formData.get("name") ?? ""),
        organizationId: organization.id,
        perDay: perDayNumber,
      });
      if (!availabilityId) throw notFound();
      const used = await setFormAvailability({ ...owner, availabilityId });
      if (!used) throw notFound();
      return data(
        { intent, ok: true as const },
        {
          headers: combineHeaders(
            headers,
            await createToastHeaders({
              title: i18n.t("bookings:builder.toasts.availabilitySaved"),
              type: "success",
            }),
          ),
        },
      );
    }
    case USE_AVAILABILITY_INTENT: {
      const used = await setFormAvailability({
        ...owner,
        availabilityId: String(formData.get("availabilityId") ?? "") || null,
      });
      if (!used) throw notFound();
      return data({ intent, ok: true as const }, { headers });
    }
    default:
      return badRequest(
        { error: "unknownIntent", intent, ok: false as const },
        { headers },
      );
  }
}

/** Autosaves don't change anything the page shows: skip reloading for them. */
export function shouldRevalidate({
  formData,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
  if (formData?.get("intent") === SAVE_FORM_DRAFT_INTENT) return false;
  return defaultShouldRevalidate;
}

export const meta: Route.MetaFunction = ({ loaderData }) => [
  { title: loaderData?.pageTitle },
];

export default function BookingFormBuilderRoute({
  loaderData,
  params,
}: Route.ComponentProps) {
  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-6 px-4 py-6 lg:px-6">
      <BookingFormBuilder
        availabilities={loaderData.availabilities}
        availabilityId={loaderData.availabilityId}
        brand={loaderData.brand}
        hasUnpublishedChanges={loaderData.hasUnpublishedChanges}
        hasWorkflow={loaderData.hasWorkflow}
        initialContent={loaderData.draft}
        key={params.sourceId}
        products={loaderData.products}
        publicUrl={loaderData.publicUrl}
        published={loaderData.published}
        qrCode={loaderData.qrCode}
        settingsUrl={href(
          "/organizations/:organizationSlug/forms/connected/:sourceId",
          {
            organizationSlug: params.organizationSlug,
            sourceId: params.sourceId,
          },
        )}
        slug={loaderData.slug}
        stats={loaderData.stats}
        title={loaderData.title}
        today={loaderData.today}
        whatsAppUrl={loaderData.whatsAppUrl}
      />
    </div>
  );
}
