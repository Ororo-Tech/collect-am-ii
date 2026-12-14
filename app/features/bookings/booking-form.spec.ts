import { describe, expect, test } from "vitest";

import {
  bookingDayIsTaken,
  saveAvailability,
  setFormAvailability,
  unavailableDays,
} from "./booking-availability.server";
import type { BookingFormContent } from "./booking-form";
import { addDays, newQuestion, todayInLagos } from "./booking-form";
import {
  bookingFormFromConnectedForm,
  changeBookingFormSlug,
  createBookingForm,
  currentBookingFormSlug,
  publishBookingForm,
  retrievePublicBookingForm,
  saveBookingFormDraft,
  submitBookingForm,
} from "./booking-form.server";
import { quoteBookingRequest } from "./booking-quote.server";
import { createPopulatedProduct } from "~/features/products/products-factories.server";
import { setupUserWithOrgAndAddAsMember } from "~/test/server-test-utils";
import { prisma } from "~/utils/database.server";

async function setup() {
  const { organization, user } = await setupUserWithOrgAndAddAsMember();
  const [premium, extra, night] = await Promise.all(
    [35_000_000, 5_000_000, 2_500_000].map((unitPriceMinor) =>
      prisma.product.create({
        data: createPopulatedProduct({
          organizationId: organization.id,
          unitPriceMinor,
        }),
      }),
    ),
  );
  if (!premium || !extra || !night) throw new Error("no products");
  const source = await createBookingForm({
    name: "Event booking",
    organizationId: organization.id,
    sample: "eventBooking",
    userId: user.id,
    workflowId: null,
  });
  const owner = { organizationId: organization.id, sourceId: source.id };
  return { extra, night, organization, owner, premium, source, user };
}

function pricedForm(products: {
  premium: string;
  extra: string;
  night: string;
}): BookingFormContent {
  return {
    intro: "Tell us about your event.",
    sections: [
      {
        description: "",
        showIf: null,
        id: "you",
        questions: [
          {
            ...newQuestion("shortText"),
            id: "name",
            label: "Full name",
            required: true,
            role: "customerName",
          },
          {
            ...newQuestion("phone"),
            id: "phone",
            label: "Phone",
            required: true,
            role: "phone",
          },
          {
            ...newQuestion("email"),
            id: "email",
            label: "Email",
            role: "email",
          },
        ],
        title: "You",
      },
      {
        description: "",
        showIf: null,
        id: "event",
        questions: [
          {
            ...newQuestion("choice"),
            id: "package",
            label: "Package",
            options: [
              { adjust: null, id: "basic", label: "Basic", productId: null },
              {
                adjust: null,
                id: "premium",
                label: "Premium",
                productId: products.premium,
              },
            ],
            required: true,
            role: "package",
          },
          {
            ...newQuestion("date"),
            id: "date",
            label: "Date",
            role: "eventDate",
          },
          {
            ...newQuestion("time"),
            afterTime: "19:00",
            id: "time",
            label: "Start time",
            productId: products.night,
            role: "eventTime",
          },
          {
            ...newQuestion("number"),
            id: "extras",
            label: "Extras",
            max: 3,
            min: 0,
            productId: products.extra,
          },
        ],
        title: "The event",
      },
    ],
    settings: {
      cautionMinor: 5_000_000,
      closesOn: null,
      outcome: "request",
      priceDisplay: "options",
    },
    thanks: "Thanks, we'll confirm your date.",
  };
}

const answers: Record<string, string[]> = {
  date: ["2030-06-01"],
  email: ["tolu@example.com"],
  extras: ["2"],
  name: ["Tolu Adeyemi"],
  package: ["premium"],
  phone: ["0812 874 3495"],
  time: ["19:30"],
};
const read = (values: Record<string, string[]>) => (id: string) =>
  values[id] ?? [];

describe("booking forms built in CollectAm", () => {
  test("given: a new form from a sample, should: start as an unpublished draft at its own address", async () => {
    const { source } = await setup();
    const form = await prisma.bookingForm.findUniqueOrThrow({
      where: { sourceId: source.id },
    });

    expect(source.kind).toEqual("native");
    expect(form.slug).toMatch(/^event-booking/);
    expect(form.publishedVersionId).toBeNull();
    expect((await retrievePublicBookingForm(form.slug))?.status).toEqual(
      "unpublished",
    );
  });

  test("given: a form missing the customer's details, should: refuse to publish and say why", async () => {
    const { owner } = await setup();
    await saveBookingFormDraft({
      ...owner,
      content: {
        intro: "",
        sections: [
          {
            description: "",
            showIf: null,
            id: "s",
            questions: [
              { ...newQuestion("longText"), id: "q", label: "Tell us" },
            ],
            title: "",
          },
        ],
        settings: {
          cautionMinor: null,
          closesOn: null,
          outcome: "request",
          priceDisplay: "options",
        },
        thanks: "",
      },
    });

    const result = await publishBookingForm({ ...owner, userId: "nobody" });

    expect(result?.status).toEqual("problems");
    expect(
      result?.status === "problems" ? result.problems.map((p) => p.code) : [],
    ).toEqual(["noName", "noContact"]);
  });

  test("given: a priced form published and answered, should: save a booking priced by option ids, with its version", async () => {
    const { owner, premium, extra, night, source } = await setup();
    await saveBookingFormDraft({
      ...owner,
      content: pricedForm({
        extra: extra.id,
        night: night.id,
        premium: premium.id,
      }),
    });

    const published = await publishBookingForm({ ...owner, userId: "member" });
    expect(published).toEqual({ status: "published", version: 1 });
    const form = await prisma.bookingForm.findUniqueOrThrow({
      where: { sourceId: source.id },
    });
    const publicForm = await retrievePublicBookingForm(form.slug);
    if (publicForm?.status !== "open") throw new Error("not open");
    expect(publicForm.prices[premium.id]?.amountMinor).toEqual(35_000_000);

    const submitted = await submitBookingForm({
      read: read(answers),
      slug: form.slug,
      submissionId: "first",
      versionId: publicForm.versionId,
    });
    if (submitted.status !== "submitted") throw new Error(submitted.status);

    const booking = await prisma.bookingRequest.findUniqueOrThrow({
      where: { id: submitted.bookingId },
    });
    expect(booking).toMatchObject({
      customerName: "Tolu Adeyemi",
      email: "tolu@example.com",
      eventDate: "2030-06-01",
      eventTime: "19:30",
      formVersionId: publicForm.versionId,
      packageAnswer: "Premium",
    });
    expect(booking.customerId).not.toBeNull();

    const quote = await quoteBookingRequest({
      bookingId: booking.id,
      organizationId: owner.organizationId,
    });
    expect(quote?.lines.map((line) => [line.productId, line.quantity])).toEqual(
      [
        [premium.id, 1],
        [night.id, 1],
        [extra.id, 2],
      ],
    );
    expect(quote?.cautionMinor).toEqual(5_000_000);

    // The same submission again (a double tap) gives back the same booking.
    const again = await submitBookingForm({
      read: read(answers),
      slug: form.slug,
      submissionId: "first",
      versionId: publicForm.versionId,
    });
    expect(again).toMatchObject({
      bookingId: booking.id,
      created: false,
      status: "submitted",
    });
  });

  test("given: wrong answers or a paused form, should: refuse the submission", async () => {
    const { owner, premium, extra, night, source } = await setup();
    await saveBookingFormDraft({
      ...owner,
      content: pricedForm({
        extra: extra.id,
        night: night.id,
        premium: premium.id,
      }),
    });
    await publishBookingForm({ ...owner, userId: "member" });
    const form = await prisma.bookingForm.findUniqueOrThrow({
      include: { publishedVersion: true },
      where: { sourceId: source.id },
    });
    const versionId = form.publishedVersion?.id ?? "";

    const invalid = await submitBookingForm({
      read: read({ ...answers, extras: ["9"], package: ["gold"] }),
      slug: form.slug,
      submissionId: "bad",
      versionId,
    });
    expect(invalid).toEqual({
      problems: { extras: "outOfRange", package: "invalid" },
      status: "invalid",
    });

    await prisma.bookingSource.update({
      data: { pausedAt: new Date() },
      where: { id: source.id },
    });
    const paused = await submitBookingForm({
      read: read(answers),
      slug: form.slug,
      submissionId: "late",
      versionId,
    });
    expect(paused).toEqual({ status: "closed" });
    expect(
      await prisma.bookingRequest.count({ where: { sourceId: source.id } }),
    ).toEqual(0);
  });

  test("given: edits after publishing, should: keep customers on the published version until the next publish", async () => {
    const { owner, premium, extra, night, source } = await setup();
    const content = pricedForm({
      extra: extra.id,
      night: night.id,
      premium: premium.id,
    });
    await saveBookingFormDraft({ ...owner, content });
    await publishBookingForm({ ...owner, userId: "member" });
    await saveBookingFormDraft({
      ...owner,
      content: { ...content, intro: "New intro" },
    });

    const form = await prisma.bookingForm.findUniqueOrThrow({
      where: { sourceId: source.id },
    });
    const before = await retrievePublicBookingForm(form.slug);
    expect(before?.status === "open" && before.content.intro).toEqual(
      "Tell us about your event.",
    );

    expect(await publishBookingForm({ ...owner, userId: "member" })).toEqual({
      status: "published",
      version: 2,
    });
    const after = await retrievePublicBookingForm(form.slug);
    expect(after?.status === "open" && after.content.intro).toEqual(
      "New intro",
    );
  });
});

/** A published form: the priced one, changed by `change`. */
async function publishedForm(
  change: (content: BookingFormContent) => BookingFormContent = (content) =>
    content,
) {
  const base = await setup();
  const content = change(
    pricedForm({
      extra: base.extra.id,
      night: base.night.id,
      premium: base.premium.id,
    }),
  );
  await saveBookingFormDraft({ ...base.owner, content });
  const published = await publishBookingForm({
    ...base.owner,
    userId: "member",
  });
  if (published?.status !== "published") {
    throw new Error(JSON.stringify(published));
  }
  const form = await prisma.bookingForm.findUniqueOrThrow({
    where: { sourceId: base.source.id },
  });
  return { ...base, form, versionId: form.publishedVersionId ?? "" };
}

describe("booking forms: phase 2", () => {
  test("given: a day with as many deals as it takes, should: close it until a deal is cancelled", async () => {
    const { owner, form, versionId, organization } = await publishedForm();
    const day = addDays(todayInLagos(), 30);
    const blocked = addDays(todayInLagos(), 40);
    const availabilityId = await saveAvailability({
      availabilityId: null,
      blockedDates: [blocked, "2001-01-01"],
      name: "Mascots",
      organizationId: organization.id,
      perDay: 1,
    });
    if (!availabilityId) throw new Error("no availability");
    expect(await setFormAvailability({ ...owner, availabilityId })).toEqual(
      true,
    );
    expect(await unavailableDays({ availabilityId })).toEqual([blocked]);

    const send = (submissionId: string, date: string) =>
      submitBookingForm({
        read: read({ ...answers, date: [date] }),
        slug: form.slug,
        submissionId,
        versionId,
      });

    expect(await send("blocked", blocked)).toEqual({
      problems: { date: "unavailable" },
      status: "invalid",
    });
    const first = await send("first", day);
    const second = await send("second", day);
    if (first.status !== "submitted" || second.status !== "submitted") {
      throw new Error("not submitted");
    }
    // Requests don't hold the day; both arrive.
    expect(
      await bookingDayIsTaken({
        bookingId: second.bookingId,
        organizationId: organization.id,
      }),
    ).toEqual(false);

    const booking = await prisma.bookingRequest.findUniqueOrThrow({
      where: { id: first.bookingId },
    });
    const deal = await prisma.deal.create({
      data: {
        bookingRequestId: booking.id,
        currency: "NGN",
        customerId: booking.customerId ?? "",
        eventAt: new Date(`${day}T18:30:00Z`),
        organizationId: organization.id,
        title: "Party",
        workflowName: "Events",
      },
    });

    expect(await unavailableDays({ availabilityId })).toEqual([day, blocked]);
    expect(
      await bookingDayIsTaken({
        bookingId: second.bookingId,
        organizationId: organization.id,
      }),
    ).toEqual(true);
    expect(await send("third", day)).toEqual({
      problems: { date: "unavailable" },
      status: "invalid",
    });

    await prisma.deal.update({
      data: { status: "cancelled" },
      where: { id: deal.id },
    });
    expect((await send("fourth", day)).status).toEqual("submitted");
  });

  test("given: files sent with a booking, should: store them privately and keep their ids", async () => {
    const { form, versionId } = await publishedForm((content) => ({
      ...content,
      sections: content.sections.map((section, index) =>
        index === 0
          ? {
              ...section,
              questions: [
                ...section.questions,
                {
                  ...newQuestion("file"),
                  id: "photo",
                  label: "Photo of your ID",
                  required: true,
                },
              ],
            }
          : section,
      ),
    }));
    const stored: string[] = [];
    const storeFile = async (file: File) => {
      stored.push(file.name);
      return `stored-${stored.length}`;
    };
    const base = {
      read: read(answers),
      slug: form.slug,
      storeFile,
      versionId,
    };

    const wrongType = await submitBookingForm({
      ...base,
      files: () => [new File(["x"], "notes.txt", { type: "text/plain" })],
      submissionId: "wrong",
    });
    expect(wrongType).toEqual({
      problems: { photo: "fileType" },
      status: "invalid",
    });
    expect(stored).toEqual([]);

    const files = () => [
      new File(["front"], "front.jpg", { type: "image/jpeg" }),
      new File(["back"], "back.pdf", { type: "application/pdf" }),
    ];
    const sent = await submitBookingForm({
      ...base,
      files,
      submissionId: "files",
    });
    if (sent.status !== "submitted") throw new Error(sent.status);
    const again = await submitBookingForm({
      ...base,
      files,
      submissionId: "files",
    });
    expect(again).toMatchObject({ bookingId: sent.bookingId, created: false });
    expect(stored).toEqual(["front.jpg", "back.pdf"]);

    const booking = await prisma.bookingRequest.findUniqueOrThrow({
      where: { id: sent.bookingId },
    });
    expect(booking.answers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          answer: "front.jpg, back.pdf",
          itemId: "photo",
          values: ["stored-1", "stored-2"],
        }),
      ]),
    );
  });

  test("given: a form whose closing day has come, should: show it as closed and refuse bookings", async () => {
    const { form, versionId } = await publishedForm((content) => ({
      ...content,
      settings: { ...content.settings, closesOn: todayInLagos() },
    }));

    expect((await retrievePublicBookingForm(form.slug))?.status).toEqual(
      "closed",
    );
    expect(
      await submitBookingForm({
        read: read(answers),
        slug: form.slug,
        submissionId: "late",
        versionId,
      }),
    ).toEqual({ status: "closed" });
  });

  test("given: a new address, should: send the old one on to it", async () => {
    const { owner, source } = await setup();
    const before = await prisma.bookingForm.findUniqueOrThrow({
      where: { sourceId: source.id },
    });
    const next = `moved-${source.id.slice(0, 8)}`;

    expect(await changeBookingFormSlug({ ...owner, slug: next })).toEqual(
      "changed",
    );
    expect(await currentBookingFormSlug(before.slug)).toEqual(next);
    expect(await currentBookingFormSlug("never-used-address")).toBeNull();

    // Another form can't take the old address while it still redirects.
    const other = await setup();
    expect(
      await changeBookingFormSlug({ ...other.owner, slug: before.slug }),
    ).toEqual("taken");
  });

  test("given: a connected Google Form, should: copy its questions into a draft, for its own organization only", async () => {
    const { organization } = await setup();
    const google = await prisma.bookingSource.create({
      data: {
        fieldMap: { customerName: "who", phone: "tel" },
        kind: "googleForm",
        name: "Old Google Form",
        organizationId: organization.id,
        questions: [
          { itemId: "who", question: "Name" },
          { itemId: "tel", question: "Phone" },
          { itemId: "notes", question: "Anything else?" },
        ],
      },
    });

    const copied = await bookingFormFromConnectedForm({
      organizationId: organization.id,
      sourceId: google.id,
    });
    expect(
      copied?.sections[0]?.questions.map((question) => [
        question.label,
        question.type,
        question.role,
      ]),
    ).toEqual([
      ["Name", "shortText", "customerName"],
      ["Phone", "phone", "phone"],
      ["Anything else?", "shortText", null],
    ]);

    const stranger = await setup();
    expect(
      await bookingFormFromConnectedForm({
        organizationId: stranger.organization.id,
        sourceId: google.id,
      }),
    ).toBeNull();
  });
});
