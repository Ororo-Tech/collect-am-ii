import { report } from "@conform-to/react/future";
import { coerceFormValue } from "@conform-to/zod/v4/future";
import type { RouterContextProvider } from "react-router";
import { data, href } from "react-router";

import { BOOKING_FIELDS, parseQuestions } from "./booking-fields";
import type { BookingFormContent } from "./booking-form";
import {
  bookingFormFromConnectedForm,
  createBookingForm,
} from "./booking-form.server";
import { COPY_FORM_PREFIX, isSampleKey } from "./booking-form-samples";
import { readQuoteMapInput } from "./booking-quote.server";
import {
  deleteBookingSource,
  retrieveActiveMembers,
  retrieveBookingSource,
  updateBookingStatus,
} from "./bookings-model.server";
import {
  buildBookingFormSchema,
  createBookingFormSchema,
  saveBookingFormSchema,
  setBookingStatusSchema,
} from "./bookings-schemas";
import { getInstance } from "~/features/localization/i18next-middleware.server";
import { organizationMembershipContext } from "~/features/organizations/organizations-middleware.server";
import { combineHeaders } from "~/utils/combine-headers.server";
import { prisma } from "~/utils/database.server";
import { badRequest, notFound } from "~/utils/http-responses.server";
import { createToastHeaders, redirectWithToast } from "~/utils/toast.server";
import { validateFormData } from "~/utils/validate-form-data.server";

type ActionArgs = {
  request: Request;
  context: Readonly<RouterContextProvider>;
  params: { organizationSlug: string };
};

async function workflowBelongsTo(workflowId: string, organizationId: string) {
  if (!workflowId) return true;
  const workflow = await prisma.workflow.findFirst({
    select: { id: true },
    where: { archivedAt: null, id: workflowId, organizationId },
  });
  return Boolean(workflow);
}

/**
 * Connects a new form. The member who adds it hears about its bookings until
 * they choose others.
 */
export async function createBookingFormAction({
  request,
  context,
  params,
}: ActionArgs) {
  const { organization, headers, user } = context.get(
    organizationMembershipContext,
  );
  const i18n = getInstance(context);
  const result = await validateFormData(
    request,
    coerceFormValue(createBookingFormSchema),
  );
  if (!result.success) {
    return result.response;
  }
  const { name, workflowId } = result.data;
  if (!(await workflowBelongsTo(workflowId, organization.id))) {
    throw notFound();
  }

  const source = await prisma.bookingSource.create({
    data: {
      createdById: user.id,
      name,
      organizationId: organization.id,
      recipients: { create: { userId: user.id } },
      workflowId: workflowId || null,
    },
  });
  return redirectWithToast(
    href("/organizations/:organizationSlug/forms/connected/:sourceId", {
      organizationSlug: params.organizationSlug,
      sourceId: source.id,
    }),
    { title: i18n.t("bookings:toasts.formCreated", { name }), type: "success" },
    { headers },
  );
}

/**
 * Creates a booking form built in CollectAm from a sample, and opens it in
 * the builder. The member who makes it hears about its bookings.
 */
export async function buildBookingFormAction({
  request,
  context,
  params,
}: ActionArgs) {
  const { organization, headers, user } = context.get(
    organizationMembershipContext,
  );
  const i18n = getInstance(context);
  const result = await validateFormData(
    request,
    coerceFormValue(buildBookingFormSchema),
  );
  if (!result.success) {
    return result.response;
  }
  const { name, workflowId, sample } = result.data;
  if (!(await workflowBelongsTo(workflowId, organization.id))) {
    throw notFound();
  }
  let content: BookingFormContent | undefined;
  if (sample.startsWith(COPY_FORM_PREFIX)) {
    const copied = await bookingFormFromConnectedForm({
      organizationId: organization.id,
      sourceId: sample.slice(COPY_FORM_PREFIX.length),
    });
    if (!copied) throw notFound();
    content = copied;
  }
  const source = await createBookingForm({
    content,
    name,
    organizationId: organization.id,
    sample: isSampleKey(sample) ? sample : "blank",
    userId: user.id,
    workflowId: workflowId || null,
  });
  return redirectWithToast(
    href("/organizations/:organizationSlug/forms/build/:sourceId", {
      organizationSlug: params.organizationSlug,
      sourceId: source.id,
    }),
    { title: i18n.t("bookings:toasts.formBuilt", { name }), type: "success" },
    { headers },
  );
}

/** Saves a connected form's settings, who it tells, and its field map. */
export async function saveBookingFormAction(
  { request, context }: ActionArgs,
  sourceId: string,
) {
  const { organization, headers } = context.get(organizationMembershipContext);
  const i18n = getInstance(context);
  const source = await retrieveBookingSource({
    organizationId: organization.id,
    sourceId,
  });
  if (!source) {
    throw notFound();
  }

  const result = await validateFormData(
    request,
    coerceFormValue(saveBookingFormSchema),
  );
  if (!result.success) {
    return result.response;
  }
  const { name, workflowId, notifyEmails, paused, recipientIds } = result.data;

  const members = await retrieveActiveMembers(organization.id);
  const memberIds = new Set(members.map((member) => member.id));
  const itemIds = new Set(
    parseQuestions(source.questions).map((q) => q.itemId),
  );
  if (
    !(await workflowBelongsTo(workflowId, organization.id)) ||
    recipientIds.some((id) => !memberIds.has(id))
  ) {
    return badRequest(
      {
        result: report(result.submission, {
          error: { formErrors: ["bookings:forms.reload"] },
        }),
      },
      { headers },
    );
  }

  const quote = result.data.quoteMap
    ? await readQuoteMapInput({
        json: result.data.quoteMap,
        organizationId: organization.id,
        questions: parseQuestions(source.questions),
      })
    : null;
  if (quote && "issue" in quote) {
    return badRequest(
      {
        result: report(result.submission, {
          error: { formErrors: [`bookings:forms.quoteMap.${quote.issue}`] },
        }),
      },
      { headers },
    );
  }

  const fieldMap = Object.fromEntries(
    BOOKING_FIELDS.flatMap((field) => {
      const itemId = result.data.fieldMap[field];
      return itemId && itemIds.has(itemId) ? [[field, itemId]] : [];
    }),
  );

  // A built-in form's field map and pricing come from its questions when
  // it's published, never from this page.
  const fromGoogle = source.kind === "googleForm";
  await prisma.$transaction([
    prisma.bookingSource.update({
      data: {
        // Only replace the map once the form has sent questions to map.
        ...(fromGoogle && itemIds.size > 0 ? { fieldMap } : {}),
        name,
        notifyEmails,
        ...(fromGoogle && quote ? { quoteMap: quote.map } : {}),
        pausedAt: paused ? (source.pausedAt ?? new Date()) : null,
        workflowId: workflowId || null,
      },
      where: { id: source.id },
    }),
    prisma.bookingSourceRecipient.deleteMany({
      where: { sourceId: source.id },
    }),
    prisma.bookingSourceRecipient.createMany({
      data: recipientIds.map((userId) => ({ sourceId: source.id, userId })),
    }),
  ]);

  return data(
    { result: report(result.submission, { reset: false }) },
    {
      headers: combineHeaders(
        headers,
        await createToastHeaders({
          title: i18n.t("bookings:toasts.formSaved", { name }),
          type: "success",
        }),
      ),
    },
  );
}

/**
 * Deletes a form: for good when nobody has answered it, otherwise taken
 * offline with its responses kept. Back to the list of forms either way.
 */
export async function deleteBookingFormAction(
  { context, params }: ActionArgs,
  sourceId: string,
) {
  const { organization, headers } = context.get(organizationMembershipContext);
  const i18n = getInstance(context);
  const outcome = await deleteBookingSource({
    organizationId: organization.id,
    sourceId,
  });
  if (!outcome) {
    throw notFound();
  }
  return redirectWithToast(
    href("/organizations/:organizationSlug/forms/connected", {
      organizationSlug: params.organizationSlug,
    }),
    {
      title: i18n.t(
        outcome === "deleted"
          ? "bookings:toasts.formDeleted"
          : "bookings:toasts.formDeletedKeptResponses",
      ),
      type: "success",
    },
    { headers },
  );
}

/** Marks a booking as declined or spam, or back to new. */
export async function setBookingStatusAction(
  { request, context }: ActionArgs,
  bookingId: string,
) {
  const { organization, headers } = context.get(organizationMembershipContext);
  const i18n = getInstance(context);
  const result = await validateFormData(request, setBookingStatusSchema);
  if (!result.success) {
    return result.response;
  }
  const updated = await updateBookingStatus({
    bookingId,
    organizationId: organization.id,
    status: result.data.status,
  });
  if (!updated) {
    throw notFound();
  }
  return data(
    { ok: true },
    {
      headers: combineHeaders(
        headers,
        await createToastHeaders({
          title: i18n.t(`bookings:toasts.status.${result.data.status}`),
          type: "success",
        }),
      ),
    },
  );
}
