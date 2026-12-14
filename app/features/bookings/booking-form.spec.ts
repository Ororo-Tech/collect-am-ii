import { describe, expect, test } from "vitest";

import type { BookingFormContent } from "./booking-form";
import { newQuestion } from "./booking-form";
import {
  createBookingForm,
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
        id: "event",
        questions: [
          {
            ...newQuestion("choice"),
            id: "package",
            label: "Package",
            options: [
              { id: "basic", label: "Basic", productId: null },
              { id: "premium", label: "Premium", productId: products.premium },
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
    settings: { cautionMinor: 5_000_000 },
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
            id: "s",
            questions: [
              { ...newQuestion("longText"), id: "q", label: "Tell us" },
            ],
            title: "",
          },
        ],
        settings: { cautionMinor: null },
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
    expect(again).toEqual({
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
