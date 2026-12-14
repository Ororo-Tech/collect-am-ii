import { createId } from "@paralleldrive/cuid2";

import { unavailableDays } from "./booking-availability.server";
import { parseAnswers, parseFieldMap, parseQuestions } from "./booking-fields";
import type {
  BookingFormContent,
  FormOutcome,
  PublishedBookingForm,
} from "./booking-form";
import {
  allQuestions,
  bookingFormContentSchema,
  FILE_TYPES,
  fieldMapOf,
  fileToken,
  MAX_FILE_BYTES,
  parseBookingFormContent,
  publishProblems,
  questionsOf,
  quoteMapOf,
  readBookingFormSubmission,
  shownQuestionIds,
  todayInLagos,
} from "./booking-form";
import { formFromConnectedForm } from "./booking-form-import";
import type { BookingFormSampleKey } from "./booking-form-samples";
import { bookingFormSample } from "./booking-form-samples";
import {
  BookingIntakeError,
  receiveBookingResponse,
} from "./booking-intake.server";
import { parseQuoteMap } from "./booking-quote";
import type { BookingFormBrand } from "./components/booking-form-view";
import type {
  LetterheadOrganization,
  ResolvedLetterhead,
} from "~/features/documents/letterhead";
import { resolveLetterhead } from "~/features/documents/letterhead";
import { retrieveLetterhead } from "~/features/documents/letterhead.server";
import type { Prisma } from "~/generated/client";
import { prisma } from "~/utils/database.server";
import { slugify } from "~/utils/slugify";

/**
 * Booking forms built in CollectAm, on the server: creating one from a
 * sample, saving its draft, publishing it, and taking a customer's
 * submission through the same intake as connected Google Forms.
 */

/** How long a customer may stay on an older version once a new one is out. */
const STALE_VERSION_MS = 24 * 60 * 60 * 1000;

const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/;

export function isValidFormSlug(slug: string) {
  return SLUG.test(slug);
}

async function slugIsFree(slug: string, exceptSourceId?: string) {
  const [taken, old] = await Promise.all([
    prisma.bookingForm.findUnique({
      select: { sourceId: true },
      where: { slug },
    }),
    prisma.bookingFormSlug.findUnique({
      select: { formId: true },
      where: { slug },
    }),
  ]);
  // A form's own old address is free for it to take back.
  return (
    (!taken || taken.sourceId === exceptSourceId) &&
    (!old || old.formId === exceptSourceId)
  );
}

/** A free public address from the form's name: "event-booking", "event-booking-2"… */
async function freeSlugFrom(name: string) {
  const base =
    slugify(name)
      .replaceAll(/[._]+/g, "-")
      .replaceAll(/-+/g, "-")
      .slice(0, 50) || "booking";
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    const candidate = attempt === 1 ? base : `${base}-${attempt}`;
    if (await slugIsFree(candidate)) return candidate;
  }
  return `${base}-${createId().slice(0, 6)}`;
}

/** Creates a booking form from a sample. Whoever creates it hears about its bookings. */
export async function createBookingForm({
  organizationId,
  userId,
  name,
  workflowId,
  sample,
  content,
}: {
  organizationId: string;
  userId: string;
  name: string;
  workflowId: string | null;
  sample: BookingFormSampleKey;
  /** Content to start from instead of the sample, like a copied form. */
  content?: BookingFormContent;
}) {
  const slug = await freeSlugFrom(name);
  return await prisma.bookingSource.create({
    data: {
      createdById: userId,
      form: {
        create: {
          draft: (content ??
            bookingFormSample(sample)) as unknown as Prisma.InputJsonValue,
          slug,
        },
      },
      kind: "native",
      name,
      organizationId,
      recipients: { create: { userId } },
      workflowId,
    },
  });
}

/** How many past responses a copied form reads to guess its questions. */
const RESPONSES_TO_READ = 100;

/**
 * A draft built-in form copied from a connected Google Form of the
 * organization's. Null when there's no such form.
 */
export async function bookingFormFromConnectedForm({
  organizationId,
  sourceId,
}: {
  organizationId: string;
  sourceId: string;
}) {
  const source = await prisma.bookingSource.findFirst({
    include: {
      requests: {
        orderBy: { submittedAt: "desc" },
        select: { answers: true },
        take: RESPONSES_TO_READ,
      },
    },
    where: {
      archivedAt: null,
      id: sourceId,
      kind: "googleForm",
      organizationId,
    },
  });
  if (!source) return null;
  const answers = new Map<string, string[]>();
  for (const request of source.requests) {
    for (const answer of parseAnswers(request.answers)) {
      answers.set(answer.itemId, [
        ...(answers.get(answer.itemId) ?? []),
        answer.answer,
      ]);
    }
  }
  return formFromConnectedForm({
    answers,
    fieldMap: parseFieldMap(source.fieldMap),
    questions: parseQuestions(source.questions),
    quoteMap: parseQuoteMap(source.quoteMap),
  });
}

/** The organization's products a form can price with. */
export async function retrieveFormProducts(organizationId: string) {
  return await prisma.product.findMany({
    orderBy: { name: "asc" },
    select: { currency: true, id: true, name: true, unitPriceMinor: true },
    where: { archivedAt: null, organizationId },
  });
}

/** A built-in form with what the builder needs. Null when it isn't one. */
export async function retrieveBookingFormForBuilder({
  organizationId,
  sourceId,
}: {
  organizationId: string;
  sourceId: string;
}) {
  const source = await prisma.bookingSource.findFirst({
    include: {
      form: {
        include: {
          publishedVersion: {
            select: { content: true, publishedAt: true, version: true },
          },
        },
      },
    },
    where: { archivedAt: null, id: sourceId, kind: "native", organizationId },
  });
  if (!source?.form) return null;
  const draft = parseBookingFormContent(source.form.draft);
  const published = source.form.publishedVersion;
  const publishedContent = published
    ? parseBookingFormContent(published.content)
    : null;
  return {
    draft,
    form: source.form,
    hasUnpublishedChanges:
      !publishedContent ||
      JSON.stringify(publishedContent) !== JSON.stringify(draft),
    published: published
      ? { publishedAt: published.publishedAt, version: published.version }
      : null,
    source,
  };
}

/** Saves the builder's draft. Customers keep seeing the published version. */
export async function saveBookingFormDraft({
  organizationId,
  sourceId,
  content,
}: {
  organizationId: string;
  sourceId: string;
  content: unknown;
}) {
  const parsed = bookingFormContentSchema.safeParse(content);
  if (!parsed.success) return { ok: false as const };
  const { count } = await prisma.bookingForm.updateMany({
    data: { draft: parsed.data as unknown as Prisma.InputJsonValue },
    where: {
      source: { archivedAt: null, kind: "native", organizationId },
      sourceId,
    },
  });
  return count === 0 ? null : { ok: true as const };
}

/** Changes the form's public address. */
export async function changeBookingFormSlug({
  organizationId,
  sourceId,
  slug,
}: {
  organizationId: string;
  sourceId: string;
  slug: string;
}) {
  if (!isValidFormSlug(slug)) return "invalid" as const;
  if (!(await slugIsFree(slug, sourceId))) return "taken" as const;
  const form = await prisma.bookingForm.findFirst({
    select: { slug: true },
    where: { source: { kind: "native", organizationId }, sourceId },
  });
  if (!form) return "invalid" as const;
  if (form.slug === slug) return "changed" as const;
  // The old address keeps leading to the form.
  await prisma.$transaction([
    prisma.bookingFormSlug.deleteMany({ where: { slug } }),
    prisma.bookingFormSlug.upsert({
      create: { formId: sourceId, slug: form.slug },
      update: { formId: sourceId },
      where: { slug: form.slug },
    }),
    prisma.bookingForm.update({ data: { slug }, where: { sourceId } }),
  ]);
  return "changed" as const;
}

/**
 * Publishes the draft as the next version, and writes the field map and
 * pricing rules every connected form has from its questions. Returns the
 * problems instead when it isn't ready.
 */
export async function publishBookingForm({
  organizationId,
  sourceId,
  userId,
}: {
  organizationId: string;
  sourceId: string;
  userId: string;
}) {
  const found = await retrieveBookingFormForBuilder({
    organizationId,
    sourceId,
  });
  if (!found) return null;
  const { draft, source } = found;
  const [products, workflow] = await Promise.all([
    retrieveFormProducts(organizationId),
    source.workflowId
      ? prisma.workflow.findFirst({
          select: { id: true },
          where: { archivedAt: null, id: source.workflowId, organizationId },
        })
      : null,
  ]);
  const problems = publishProblems(
    draft,
    new Set(products.map((product) => product.id)),
    { hasWorkflow: Boolean(workflow) },
  );
  if (problems.length > 0) {
    return { problems, status: "problems" as const };
  }
  const content: PublishedBookingForm = { ...draft, title: source.name };
  const version = await prisma.$transaction(async (tx) => {
    const latest = await tx.bookingFormVersion.findFirst({
      orderBy: { version: "desc" },
      select: { version: true },
      where: { formId: sourceId },
    });
    const created = await tx.bookingFormVersion.create({
      data: {
        content: content as unknown as Prisma.InputJsonValue,
        formId: sourceId,
        publishedById: userId,
        version: (latest?.version ?? 0) + 1,
      },
    });
    await tx.bookingForm.update({
      data: { publishedVersionId: created.id },
      where: { sourceId },
    });
    await tx.bookingSource.update({
      data: {
        fieldMap: fieldMapOf(draft),
        questions: questionsOf(draft),
        quoteMap: quoteMapOf(draft) as unknown as Prisma.InputJsonValue,
      },
      where: { id: sourceId },
    });
    return created;
  });
  return { status: "published" as const, version: version.version };
}

/** Throws away the draft's changes, back to the published version. */
export async function discardBookingFormDraft({
  organizationId,
  sourceId,
}: {
  organizationId: string;
  sourceId: string;
}) {
  const found = await retrieveBookingFormForBuilder({
    organizationId,
    sourceId,
  });
  if (!found?.form.publishedVersion) return false;
  const published = parseBookingFormContent(
    found.form.publishedVersion.content,
  );
  await prisma.bookingForm.update({
    data: { draft: published as unknown as Prisma.InputJsonValue },
    where: { sourceId },
  });
  return true;
}

/** What a booking form borrows from the business's letterhead. */
export function brandOf(letterhead: ResolvedLetterhead): BookingFormBrand {
  return {
    bodyFont: letterhead.bodyFont,
    logo: letterhead.logo,
    mainColor: letterhead.mainColor,
    name: letterhead.name,
    onMain: letterhead.onMain,
    tagline: letterhead.tagline,
    textColor: letterhead.textColor,
  };
}

/** The organization's booking form look, from its letterhead (or its name and logo). */
export async function bookingFormBrand(organizationId: string) {
  const organization = await prisma.organization.findUniqueOrThrow({
    select: { billingEmail: true, imageUrl: true, name: true },
    where: { id: organizationId },
  });
  const letterhead = resolveLetterhead(
    await retrieveLetterhead(organizationId),
    organizationOf(organization),
  );
  return { brand: brandOf(letterhead), letterhead };
}

function organizationOf(organization: {
  name: string;
  imageUrl: string | null;
  billingEmail: string;
}): LetterheadOrganization {
  return {
    billingEmail: organization.billingEmail,
    imageUrl: organization.imageUrl ?? "",
    name: organization.name,
  };
}

/**
 * Everything the public form needs: the published version, the prices of
 * the products it links to, and the business's letterhead. Null when there
 * is no form at this address.
 */
/** The form's current address when `slug` is one it used to have. */
export async function currentBookingFormSlug(slug: string) {
  const old = await prisma.bookingFormSlug.findUnique({
    select: { form: { select: { slug: true } } },
    where: { slug },
  });
  return old?.form.slug ?? null;
}

/** Whether a form's closing day has come. */
function closedOn(content: BookingFormContent, today: string) {
  return Boolean(
    content.settings.closesOn && today >= content.settings.closesOn,
  );
}

export async function retrievePublicBookingForm(slug: string) {
  const form = await prisma.bookingForm.findUnique({
    include: {
      publishedVersion: { select: { content: true, id: true } },
      source: {
        include: {
          organization: {
            select: {
              billingEmail: true,
              id: true,
              imageUrl: true,
              name: true,
            },
          },
        },
      },
    },
    where: { slug },
  });
  if (!form || form.source.archivedAt) return null;
  const organization = organizationOf(form.source.organization);
  const letterhead = resolveLetterhead(
    await retrieveLetterhead(form.source.organizationId),
    organization,
  );
  if (!form.publishedVersion || form.source.pausedAt) {
    return {
      letterhead,
      status: form.source.pausedAt
        ? ("paused" as const)
        : ("unpublished" as const),
      title: form.source.name,
    };
  }
  const content = parseBookingFormContent(form.publishedVersion.content);
  if (closedOn(content, todayInLagos())) {
    return { letterhead, status: "closed" as const, title: form.source.name };
  }
  const productIds = [
    ...new Set(
      allQuestions(content).flatMap((question) =>
        [
          question.productId,
          ...question.options.map((o) => o.productId),
        ].filter((value): value is string => Boolean(value)),
      ),
    ),
  ];
  const products = await prisma.product.findMany({
    select: { currency: true, id: true, unitPriceMinor: true },
    where: {
      archivedAt: null,
      id: { in: productIds },
      organizationId: form.source.organizationId,
    },
  });
  return {
    content,
    letterhead,
    unavailableDays: await unavailableDays({
      availabilityId: form.availabilityId,
    }),
    prices: Object.fromEntries(
      products.map((product) => [
        product.id,
        { amountMinor: product.unitPriceMinor, currency: product.currency },
      ]),
    ),
    formId: form.sourceId,
    status: "open" as const,
    title: form.source.name,
    versionId: form.publishedVersion.id,
  };
}

export type BookingFormSubmissionResult =
  | {
      status: "submitted";
      bookingId: string;
      created: boolean;
      organizationId: string;
      /** How far the form takes the booking on its own. */
      outcome: FormOutcome;
    }
  | { status: "invalid"; problems: Record<string, string> }
  | { status: "closed" }
  | { status: "stale" };

/** Why a file a customer sent was refused, or null when it's fine. */
export function fileProblem(file: File) {
  if (file.size > MAX_FILE_BYTES) return "fileTooLarge" as const;
  if (!(FILE_TYPES as readonly string[]).includes(file.type)) {
    return "fileType" as const;
  }
  return null;
}

/**
 * Takes a customer's submission: checks it against the version they
 * answered (questions shown, dates free, files allowed), stores any files
 * privately, then saves it through the connected-form intake. The same
 * `submissionId` twice (a double tap, a retry) returns the first booking.
 */
export async function submitBookingForm({
  slug,
  versionId,
  submissionId,
  read,
  files = () => [],
  storeFile,
  now = new Date(),
}: {
  slug: string;
  versionId: string;
  submissionId: string;
  read: (questionId: string) => string[];
  /** The files sent for a file question. */
  files?: (questionId: string) => File[];
  /** Stores a file privately and gives back its id. */
  storeFile?: (
    file: File,
    context: { organizationId: string; sourceId: string },
  ) => Promise<string>;
  now?: Date;
}): Promise<BookingFormSubmissionResult> {
  const form = await prisma.bookingForm.findUnique({
    include: { source: true },
    where: { slug },
  });
  if (
    !form ||
    form.source.archivedAt ||
    form.source.pausedAt ||
    !form.publishedVersionId
  ) {
    return { status: "closed" };
  }
  const version = await prisma.bookingFormVersion.findFirst({
    where: { formId: form.sourceId, id: versionId },
  });
  if (!version) return { status: "stale" };
  if (
    version.id !== form.publishedVersionId &&
    now.getTime() - version.publishedAt.getTime() > STALE_VERSION_MS
  ) {
    const current = await prisma.bookingFormVersion.findUnique({
      select: { publishedAt: true },
      where: { id: form.publishedVersionId },
    });
    if (
      current &&
      now.getTime() - current.publishedAt.getTime() > STALE_VERSION_MS
    ) {
      return { status: "stale" };
    }
  }

  const content: BookingFormContent = parseBookingFormContent(version.content);
  const today = todayInLagos(now);
  if (closedOn(content, today)) return { status: "closed" };
  const taken = new Set(
    await unavailableDays({ availabilityId: form.availabilityId, from: today }),
  );
  const fileQuestions = new Set(
    allQuestions(content)
      .filter((question) => question.type === "file")
      .map((question) => question.id),
  );
  const sentFiles = (questionId: string) =>
    files(questionId).filter((file) => file.size > 0);
  const context = { today, unavailable: (day: string) => taken.has(day) };

  // Check everything with stand-ins for the files first, so nothing is
  // stored for a submission that's sent back.
  const readWith = (tokens: Map<string, string[]>) => (questionId: string) =>
    fileQuestions.has(questionId)
      ? (tokens.get(questionId) ?? [])
      : read(questionId);
  const standIns = new Map(
    [...fileQuestions].map((questionId) => [
      questionId,
      sentFiles(questionId).map((file, index) =>
        fileToken(`pending-${index}`, file.name),
      ),
    ]),
  );
  const checked = readBookingFormSubmission(
    content,
    readWith(standIns),
    context,
  );
  const problems: Record<string, string> = { ...checked.problems };
  const shown = shownQuestionIds(content, readWith(standIns));
  for (const questionId of fileQuestions) {
    if (!shown.has(questionId) || problems[questionId]) continue;
    const problem = sentFiles(questionId).map(fileProblem).find(Boolean);
    if (problem) problems[questionId] = problem;
  }
  if (Object.keys(problems).length > 0) {
    return { problems, status: "invalid" };
  }

  // The same submission again (a double tap) gets its booking back without
  // storing its files twice.
  const existing = await prisma.bookingRequest.findUnique({
    select: { id: true },
    where: {
      sourceId_externalId: {
        externalId: `form:${submissionId}`,
        sourceId: form.sourceId,
      },
    },
  });
  const submitted = {
    organizationId: form.source.organizationId,
    outcome: content.settings.outcome,
    status: "submitted" as const,
  };
  if (existing) {
    return { ...submitted, bookingId: existing.id, created: false };
  }

  const tokens = new Map<string, string[]>();
  for (const questionId of fileQuestions) {
    if (!shown.has(questionId) || !storeFile) continue;
    const stored: string[] = [];
    for (const file of sentFiles(questionId)) {
      const fileId = await storeFile(file, {
        organizationId: form.source.organizationId,
        sourceId: form.sourceId,
      });
      stored.push(fileToken(fileId, file.name));
    }
    tokens.set(questionId, stored);
  }
  const { answers } = readBookingFormSubmission(
    content,
    readWith(tokens),
    context,
  );
  try {
    const { booking, created } = await receiveBookingResponse({
      formVersionId: version.id,
      organizationId: form.source.organizationId,
      payload: {
        answers,
        respondentEmail: null,
        responseId: `form:${submissionId}`,
        submittedAt: now,
      },
      sourceId: form.sourceId,
    });
    return { ...submitted, bookingId: booking.id, created };
  } catch (error) {
    if (error instanceof BookingIntakeError) return { status: "closed" };
    throw error;
  }
}
