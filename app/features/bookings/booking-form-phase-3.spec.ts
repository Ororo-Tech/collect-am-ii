import { describe, expect, test, vi } from "vitest";

import type { BookingFormContent, FormOutcome } from "./booking-form";
import { addDays, newQuestion, todayInLagos } from "./booking-form";
import {
  createBookingForm,
  publishBookingForm,
  saveBookingFormDraft,
  submitBookingForm,
} from "./booking-form.server";
import { runBookingOutcome } from "./booking-form-outcome.server";
import { bookingFormStats, recordFormVisit } from "./booking-form-stats.server";
import { runAssistantTool } from "~/features/assistant/assistant-tools.server";
import { WORKFLOW_SAMPLES } from "~/features/workflows/workflow-samples";
import { saveWorkflowWithStepsToDatabase } from "~/features/workflows/workflows-model.server";
import { setupUserWithOrgAndAddAsMember } from "~/test/server-test-utils";
import { prisma } from "~/utils/database.server";

vi.mock("~/features/templates/shared/utils/pdf-generator.server", () => ({
  generatePDF: vi.fn().mockResolvedValue(Buffer.from("mock-pdf-content")),
}));

async function setup({ withWorkflow = true } = {}) {
  const { organization, user } = await setupUserWithOrgAndAddAsMember();
  const workflow = withWorkflow
    ? await saveWorkflowWithStepsToDatabase({
        description: "",
        name: "Event booking",
        organizationId: organization.id,
        sampleKey: "eventCentreBooking",
        steps: WORKFLOW_SAMPLES.eventCentreBooking.map(
          ({ stepName, ...settings }) => ({
            ...settings,
            name: stepName,
            templateId: null,
          }),
        ),
      })
    : null;
  const product = await prisma.product.create({
    data: {
      currency: "NGN",
      name: "Unforgettable Moment",
      organizationId: organization.id,
      unitPriceMinor: 35_000_000,
    },
  });
  const source = await createBookingForm({
    name: "Surprise booking",
    organizationId: organization.id,
    sample: "blank",
    userId: user.id,
    workflowId: workflow?.id ?? null,
  });
  const owner = { organizationId: organization.id, sourceId: source.id };
  return { organization, owner, product, source, user, workflow };
}

function content(productId: string, outcome: FormOutcome): BookingFormContent {
  return {
    intro: "",
    sections: [
      {
        description: "",
        id: "s1",
        questions: [
          {
            ...newQuestion("shortText"),
            id: "name",
            label: "Name",
            required: true,
            role: "customerName",
          },
          {
            ...newQuestion("email"),
            id: "email",
            label: "Email",
            required: true,
            role: "email",
          },
          {
            ...newQuestion("choice"),
            id: "package",
            label: "Package",
            options: [
              { adjust: null, id: "moment", label: "Moment", productId },
              { adjust: null, id: "custom", label: "Custom", productId: null },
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
        ],
        showIf: null,
        title: "",
      },
    ],
    settings: {
      cautionMinor: null,
      closesOn: null,
      outcome,
      priceDisplay: "options",
    },
    thanks: "",
  };
}

async function submitted(
  base: Awaited<ReturnType<typeof setup>>,
  outcome: FormOutcome,
  pick = "moment",
) {
  await saveBookingFormDraft({
    ...base.owner,
    content: content(base.product.id, outcome),
  });
  const published = await publishBookingForm({
    ...base.owner,
    userId: base.user.id,
  });
  if (published?.status !== "published") {
    throw new Error(JSON.stringify(published));
  }
  const form = await prisma.bookingForm.findUniqueOrThrow({
    where: { sourceId: base.source.id },
  });
  const values: Record<string, string[]> = {
    date: [addDays(todayInLagos(), 20)],
    email: ["tolu@example.com"],
    name: ["Tolu Adeyemi"],
    package: [pick],
  };
  const result = await submitBookingForm({
    read: (id) => values[id] ?? [],
    slug: form.slug,
    submissionId: `s-${outcome}-${pick}`,
    versionId: form.publishedVersionId ?? "",
  });
  if (result.status !== "submitted" || result.outcome !== outcome) {
    throw new Error(JSON.stringify(result));
  }
  return result;
}

describe("booking form outcomes", () => {
  test("given: draft for me, should: start the deal with its first document drafted, by the form", async () => {
    const base = await setup();
    const result = await submitted(base, "draft");

    const ran = await runBookingOutcome(result);
    if (ran.outcome !== "draft") throw new Error(ran.outcome);
    expect(ran.shareUrl).toBeNull();

    const deal = await prisma.deal.findUniqueOrThrow({
      include: { documents: true, events: true },
      where: { id: ran.dealId },
    });
    expect(deal.bookingRequestId).toEqual(result.bookingId);
    expect(deal.documents.map((document) => document.status)).toEqual([
      "draft",
    ]);
    expect(deal.events.every((event) => event.via === "form")).toEqual(true);
    expect(
      (
        await prisma.bookingRequest.findUniqueOrThrow({
          where: { id: result.bookingId },
        })
      ).status,
    ).toEqual("drafted");

    // Running it again doesn't start a second deal.
    expect(await runBookingOutcome(result)).toEqual({
      outcome: "request",
      problem: null,
    });
    expect(
      await prisma.deal.count({
        where: { bookingRequestId: result.bookingId },
      }),
    ).toEqual(1);
  });

  test("given: start the deal, should: send the first document and give the deal room link", async () => {
    const base = await setup();
    const result = await submitted(base, "startDeal");

    const ran = await runBookingOutcome(result);
    if (ran.outcome !== "startDeal") throw new Error(ran.outcome);
    expect(ran.shareUrl).toMatch(/\/d\//);
    expect(ran.effects.emails).toHaveLength(1);
    const documents = await prisma.dealDocument.findMany({
      where: { dealId: ran.dealId },
    });
    expect(documents.every((document) => document.sentAt !== null)).toEqual(
      true,
    );
  });

  test("given: an answer the form can't price, should: wait as a request and say why", async () => {
    const base = await setup();
    const result = await submitted(base, "startDeal", "custom");

    expect(await runBookingOutcome(result)).toEqual({
      outcome: "request",
      problem: "notPriced",
    });
    const booking = await prisma.bookingRequest.findUniqueOrThrow({
      where: { id: result.bookingId },
    });
    expect(booking.outcomeProblem).toEqual("notPriced");
    expect(
      await prisma.deal.count({ where: { bookingRequestId: booking.id } }),
    ).toEqual(0);
  });

  test("given: an automatic outcome without a workflow, should: refuse to publish", async () => {
    const base = await setup({ withWorkflow: false });
    await saveBookingFormDraft({
      ...base.owner,
      content: content(base.product.id, "startDeal"),
    });

    const published = await publishBookingForm({
      ...base.owner,
      userId: base.user.id,
    });

    expect(
      published?.status === "problems"
        ? published.problems.map((problem) => problem.code)
        : [],
    ).toEqual(["outcomeNeedsWorkflow"]);
  });
});

describe("booking form stats", () => {
  test("given: views, starts and a response, should: count them for the last days", async () => {
    const base = await setup();
    const result = await submitted(base, "request");
    await recordFormVisit({ formId: base.source.id, kind: "views" });
    await recordFormVisit({ formId: base.source.id, kind: "views" });
    await recordFormVisit({ formId: base.source.id, kind: "starts" });
    await recordFormVisit({
      formId: base.source.id,
      kind: "views",
      now: new Date(Date.now() - 60 * 86_400_000),
    });

    expect(await bookingFormStats({ formId: base.source.id })).toEqual({
      days: 30,
      starts: 1,
      submissions: 1,
      views: 2,
    });
    expect(result.created).toEqual(true);
  });
});

describe("assistant booking form tools", () => {
  test("given: a request to build a form, should: create a draft and change it, keeping ids", async () => {
    const base = await setup();
    const context = {
      organizationId: base.organization.id,
      userId: base.user.id,
    };

    const created = await runAssistantTool(
      "create_booking_form",
      { name: "Appointments", sample: "appointment" },
      context,
    );
    if (!created.ok) throw new Error(JSON.stringify(created.error));
    const form = created.data as {
      formId: string;
      content: BookingFormContent;
      publishedVersion: number | null;
    };
    expect(form.publishedVersion).toBeNull();
    const firstQuestion = form.content.sections[0]?.questions[0];

    const changed = await runAssistantTool(
      "update_booking_form",
      {
        content: {
          ...form.content,
          sections: [
            ...form.content.sections,
            {
              description: "",
              questions: [{ label: "Anything else?", type: "longText" }],
              title: "Last thing",
            },
          ],
        },
        formId: form.formId,
        workflowId: base.workflow?.id,
      },
      context,
    );
    if (!changed.ok) throw new Error(JSON.stringify(changed.error));
    const saved = changed.data as { content: BookingFormContent };
    expect(saved.content.sections[0]?.questions[0]?.id).toEqual(
      firstQuestion?.id,
    );
    expect(saved.content.sections.at(-1)?.questions[0]).toMatchObject({
      label: "Anything else?",
      type: "longText",
    });
    expect(saved.content.sections.at(-1)?.questions[0]?.id).toBeTruthy();
    expect(
      (
        await prisma.bookingSource.findUniqueOrThrow({
          where: { id: form.formId },
        })
      ).workflowId,
    ).toEqual(base.workflow?.id);

    // Another organization's member can't read or change it.
    const stranger = await setupUserWithOrgAndAddAsMember();
    const denied = await runAssistantTool(
      "get_booking_form",
      { formId: form.formId },
      { organizationId: stranger.organization.id, userId: stranger.user.id },
    );
    expect(denied).toMatchObject({
      error: { code: "formNotFound" },
      ok: false,
    });
  });
});
