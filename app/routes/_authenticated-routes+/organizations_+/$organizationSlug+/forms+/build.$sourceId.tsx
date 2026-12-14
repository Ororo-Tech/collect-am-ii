import { data, href } from "react-router";

import type { Route } from "./+types/build.$sourceId";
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
  const [products, { brand }, qrCode] = await Promise.all([
    retrieveFormProducts(organization.id),
    bookingFormBrand(organization.id),
    found.published ? bookingFormQrCode(publicUrl) : null,
  ]);
  return data(
    {
      brand,
      breadcrumb: {
        title: found.source.name,
        to: href("/organizations/:organizationSlug/forms/build/:sourceId", {
          organizationSlug: params.organizationSlug,
          sourceId: found.source.id,
        }),
      },
      draft: found.draft,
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
    default:
      return badRequest(
        { error: "unknownIntent", intent, ok: false as const },
        { headers },
      );
  }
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
        brand={loaderData.brand}
        hasUnpublishedChanges={loaderData.hasUnpublishedChanges}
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
        title={loaderData.title}
        today={loaderData.today}
        whatsAppUrl={loaderData.whatsAppUrl}
      />
    </div>
  );
}
