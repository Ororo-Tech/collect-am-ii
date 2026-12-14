import { z } from "zod";

import type { AssistantToolContext } from "./assistant-tool";
import { AssistantToolError } from "./assistant-tool";
import {
  bookingFormContentSchema,
  newFormItemId,
  publishProblems,
} from "~/features/bookings/booking-form";
import {
  bookingFormFromConnectedForm,
  createBookingForm,
  retrieveBookingFormForBuilder,
  retrieveFormProducts,
  saveBookingFormDraft,
} from "~/features/bookings/booking-form.server";
import { BOOKING_FORM_SAMPLE_KEYS } from "~/features/bookings/booking-form-samples";
import { prisma } from "~/utils/database.server";

z.config({ jitless: true });

/**
 * The assistant's booking form tools: list the forms, read one, start one
 * from a sample or a connected Google Form, and change its draft. Customers
 * only ever see a form once a member presses Publish in the builder, so
 * these change drafts and nothing customers see.
 */

const PUBLISH_HINT =
  "Customers don't see changes until the member presses Publish on the form, under Forms → Your forms.";

function publicUrl(slug: string) {
  const appUrl = (process.env.APP_URL ?? "").replace(/\/$/, "");
  return `${appUrl}/book/${slug}`;
}

async function workflowIsActive(organizationId: string, workflowId: string) {
  return Boolean(
    await prisma.workflow.findFirst({
      select: { id: true },
      where: { archivedAt: null, id: workflowId, organizationId },
    }),
  );
}

export const listBookingFormsInputSchema = z.object({});

/** The organization's forms, built in CollectAm or connected. */
export async function listBookingForms(
  _input: z.output<typeof listBookingFormsInputSchema>,
  { organizationId }: AssistantToolContext,
) {
  const sources = await prisma.bookingSource.findMany({
    include: {
      _count: { select: { requests: true } },
      form: { select: { publishedVersionId: true, slug: true } },
      workflow: { select: { name: true } },
    },
    orderBy: { createdAt: "asc" },
    where: { archivedAt: null, organizationId },
  });
  return {
    forms: sources.map((source) => ({
      formId: source.id,
      kind: source.kind === "native" ? "builtIn" : "googleForm",
      link: source.form ? publicUrl(source.form.slug) : null,
      name: source.name,
      paused: source.pausedAt !== null,
      published:
        source.kind === "native"
          ? Boolean(source.form?.publishedVersionId)
          : true,
      responses: source._count.requests,
      workflow: source.workflow?.name ?? null,
    })),
  };
}

export const getBookingFormInputSchema = z.object({
  formId: z.string().min(1),
});

async function loadForm(organizationId: string, formId: string) {
  const found = await retrieveBookingFormForBuilder({
    organizationId,
    sourceId: formId,
  });
  if (!found) {
    throw new AssistantToolError(
      "formNotFound",
      "There's no built-in form with that id. Call list_booking_forms; a Google Form can't be edited here, but create_booking_form can copy it.",
    );
  }
  return found;
}

/** A built-in form's draft in full, and what stops it being published. */
export async function getBookingForm(
  { formId }: z.output<typeof getBookingFormInputSchema>,
  { organizationId }: AssistantToolContext,
) {
  const found = await loadForm(organizationId, formId);
  const [products, hasWorkflow] = await Promise.all([
    retrieveFormProducts(organizationId),
    found.source.workflowId
      ? workflowIsActive(organizationId, found.source.workflowId)
      : false,
  ]);
  return {
    content: found.draft,
    formId: found.source.id,
    hasUnpublishedChanges: found.hasUnpublishedChanges,
    link: publicUrl(found.form.slug),
    name: found.source.name,
    note: PUBLISH_HINT,
    publishedVersion: found.published?.version ?? null,
    publishProblems: publishProblems(
      found.draft,
      new Set(products.map((product) => product.id)),
      { hasWorkflow },
    ),
    workflowId: hasWorkflow ? found.source.workflowId : null,
  };
}

export const createBookingFormInputSchema = z.object({
  name: z.string().trim().min(1).max(100),
  sample: z
    .enum(BOOKING_FORM_SAMPLE_KEYS)
    .optional()
    .default("eventBooking")
    .describe("Where its questions start from, when not copying a form."),
  copyFromFormId: z
    .string()
    .min(1)
    .optional()
    .describe(
      "A connected Google Form's formId: its questions, roles and prices are copied into the new form.",
    ),
  workflowId: z
    .string()
    .min(1)
    .optional()
    .describe("The workflow its responses follow (list_workflows)."),
});

/** A new built-in form, as a draft. */
export async function createBookingFormTool(
  input: z.output<typeof createBookingFormInputSchema>,
  { organizationId, userId }: AssistantToolContext,
) {
  if (
    input.workflowId &&
    !(await workflowIsActive(organizationId, input.workflowId))
  ) {
    throw new AssistantToolError(
      "workflowNotFound",
      "There's no workflow with that id. Call list_workflows.",
    );
  }
  const content = input.copyFromFormId
    ? await bookingFormFromConnectedForm({
        organizationId,
        sourceId: input.copyFromFormId,
      })
    : undefined;
  if (input.copyFromFormId && !content) {
    throw new AssistantToolError(
      "formNotFound",
      "There's no connected Google Form with that id. Call list_booking_forms.",
    );
  }
  const source = await createBookingForm({
    content: content ?? undefined,
    name: input.name,
    organizationId,
    sample: input.sample,
    userId,
    workflowId: input.workflowId ?? null,
  });
  return {
    ...(await getBookingForm(
      { formId: source.id },
      { organizationId, userId },
    )),
    created: true,
  };
}

/** Gives new sections, questions and options an id, keeping existing ones. */
function withIds(content: unknown): unknown {
  if (!content || typeof content !== "object") return content;
  const record = content as Record<string, unknown>;
  const sections = Array.isArray(record.sections) ? record.sections : [];
  const ensure = (item: unknown) =>
    item && typeof item === "object" && !(item as { id?: unknown }).id
      ? { ...(item as object), id: newFormItemId() }
      : item;
  return {
    ...record,
    sections: sections.map((section) => {
      const withId = ensure(section) as Record<string, unknown>;
      const questions = Array.isArray(withId?.questions)
        ? withId.questions
        : [];
      return {
        ...withId,
        questions: questions.map((question) => {
          const q = ensure(question) as Record<string, unknown>;
          return Array.isArray(q?.options)
            ? { ...q, options: q.options.map(ensure) }
            : q;
        }),
      };
    }),
  };
}

export const updateBookingFormInputSchema = z.object({
  formId: z.string().min(1),
  content: z
    .record(z.string(), z.unknown())
    .describe(
      "The whole form, in the shape get_booking_form returns: { intro, thanks, sections: [{ id, title, description, showIf, questions: [...] }], settings }. Keep the ids of existing sections, questions and options; leave id out for new ones.",
    ),
  workflowId: z
    .string()
    .min(1)
    .nullable()
    .optional()
    .describe("Changes the workflow its responses follow; null for none."),
});

/** Replaces a built-in form's draft. */
export async function updateBookingForm(
  input: z.output<typeof updateBookingFormInputSchema>,
  context: AssistantToolContext,
) {
  const { organizationId } = context;
  await loadForm(organizationId, input.formId);
  const parsed = bookingFormContentSchema.safeParse(withIds(input.content));
  if (!parsed.success) {
    throw new AssistantToolError(
      "formInvalid",
      "That form doesn't fit the form's shape. Fix what the issues say and send the whole form again.",
      {
        issues: parsed.error.issues.slice(0, 10).map((issue) => ({
          message: issue.message,
          path: issue.path.join("."),
        })),
      },
    );
  }
  if (input.workflowId !== undefined) {
    if (
      input.workflowId &&
      !(await workflowIsActive(organizationId, input.workflowId))
    ) {
      throw new AssistantToolError(
        "workflowNotFound",
        "There's no workflow with that id. Call list_workflows.",
      );
    }
    await prisma.bookingSource.updateMany({
      data: { workflowId: input.workflowId },
      where: { id: input.formId, organizationId },
    });
  }
  await saveBookingFormDraft({
    content: parsed.data,
    organizationId,
    sourceId: input.formId,
  });
  return {
    ...(await getBookingForm({ formId: input.formId }, context)),
    saved: true,
  };
}
