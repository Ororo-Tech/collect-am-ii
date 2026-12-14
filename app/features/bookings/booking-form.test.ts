import { describe, expect, test } from "vitest";

import type { BookingFormContent, FormQuestion } from "./booking-form";
import {
  fieldMapOf,
  newQuestion,
  publishProblems,
  quoteMapOf,
  readBookingFormSubmission,
} from "./booking-form";
import { bookingFormSample } from "./booking-form-samples";
import { quoteBooking } from "./booking-quote";

function q(
  type: FormQuestion["type"],
  extra: Partial<FormQuestion> = {},
): FormQuestion {
  return { ...newQuestion(type), label: `${type} question`, ...extra };
}

const name = q("shortText", {
  id: "name",
  required: true,
  role: "customerName",
});
const phone = q("phone", { id: "phone", required: true, role: "phone" });
const service = q("choice", {
  id: "service",
  options: [
    { id: "basic", label: "Basic", productId: "prod-basic" },
    { id: "premium", label: "Premium package", productId: "prod-premium" },
    { id: "custom", label: "Something else", productId: null },
  ],
  required: true,
  role: "package",
});
const guests = q("number", {
  id: "guests",
  max: 50,
  min: 0,
  productId: "prod-seat",
});
const delivery = q("yesNo", { id: "delivery", productId: "prod-delivery" });
const start = q("time", {
  afterTime: "19:00",
  id: "start",
  productId: "prod-night",
  role: "eventTime",
});
const date = q("date", { id: "date", minDaysAhead: 2, role: "eventDate" });
const colours = q("checkboxes", {
  id: "colours",
  options: [
    { id: "red", label: "Red", productId: null },
    { id: "gold", label: "Gold", productId: null },
  ],
});

const content: BookingFormContent = {
  intro: "",
  sections: [
    { description: "", id: "s1", questions: [name, phone], title: "You" },
    {
      description: "",
      id: "s2",
      questions: [service, guests, delivery, start, date, colours],
      title: "The job",
    },
  ],
  settings: { cautionMinor: 5_000_000 },
  thanks: "",
};

const products = new Set([
  "prod-basic",
  "prod-premium",
  "prod-seat",
  "prod-delivery",
  "prod-night",
]);

describe("publishProblems()", () => {
  test("given: a complete form, should: have none", () => {
    expect(publishProblems(content, products)).toEqual([]);
  });

  test("given: every sample, should: only miss what the business fills in", () => {
    for (const key of [
      "eventBooking",
      "quoteRequest",
      "order",
      "blank",
    ] as const) {
      expect(publishProblems(bookingFormSample(key), new Set())).toEqual([]);
    }
  });

  test("given: gaps, should: name each one", () => {
    const broken: BookingFormContent = {
      ...content,
      sections: [
        {
          description: "",
          id: "s",
          questions: [
            q("shortText", { id: "a", label: "", role: "venue" }),
            q("address", { id: "b", role: "venue" }),
            q("choice", {
              id: "c",
              options: [{ id: "o", label: "Only", productId: "gone" }],
            }),
            q("time", { afterTime: "19:00", id: "d" }),
          ],
          title: "",
        },
      ],
    };
    expect(
      publishProblems(broken, products)
        .map((p) => p.code)
        .sort(),
    ).toEqual(
      [
        "duplicateRole",
        "emptyLabel",
        "missingProduct",
        "nightFee",
        "noContact",
        "noName",
        "tooFewOptions",
      ].sort(),
    );
  });
});

describe("what publishing writes", () => {
  test("given: roles and prices, should: make the field map and pricing rules", () => {
    expect(fieldMapOf(content)).toEqual({
      customerName: "name",
      eventDate: "date",
      eventTime: "start",
      package: "service",
      phone: "phone",
    });
    expect(quoteMapOf(content)).toEqual({
      cautionMinor: 5_000_000,
      rules: [
        {
          itemId: "service",
          kind: "answer",
          optionId: "basic",
          productId: "prod-basic",
          text: "Basic",
        },
        {
          itemId: "service",
          kind: "answer",
          optionId: "premium",
          productId: "prod-premium",
          text: "Premium package",
        },
        { itemId: "guests", kind: "count", productId: "prod-seat" },
        {
          itemId: "delivery",
          kind: "answer",
          optionId: "yes",
          productId: "prod-delivery",
          text: "Yes",
        },
        { kind: "after", productId: "prod-night", time: "19:00" },
      ],
    });
  });
});

describe("readBookingFormSubmission()", () => {
  const sent: Record<string, string[]> = {
    colours: ["red", "gold"],
    date: ["2026-12-19"],
    delivery: ["yes"],
    guests: ["3"],
    name: ["  Tolu Adeyemi "],
    phone: ["0812 874 3495"],
    service: ["premium"],
    start: ["19:30"],
  };
  const read = (values: Record<string, string[]>) => (id: string) =>
    values[id] ?? [];

  test("given: good answers, should: store labels with the chosen option ids, and price them by id", () => {
    const { answers, problems } = readBookingFormSubmission(
      content,
      read(sent),
      "2026-12-13",
    );

    expect(problems).toEqual({});
    expect(answers).toContainEqual({
      answer: "Premium package",
      itemId: "service",
      question: "choice question",
      values: ["premium"],
    });
    expect(answers).toContainEqual({
      answer: "Red, Gold",
      itemId: "colours",
      question: "checkboxes question",
      values: ["red", "gold"],
    });
    expect(answers.find((a) => a.itemId === "name")?.answer).toEqual(
      "Tolu Adeyemi",
    );

    const quote = quoteBooking({
      answers,
      eventTime: "19:30",
      map: quoteMapOf(content),
    });
    expect(
      quote.lines.map(({ productId, quantity }) => [productId, quantity]),
    ).toEqual([
      ["prod-premium", 1],
      ["prod-seat", 3],
      ["prod-delivery", 1],
      ["prod-night", 1],
    ]);
  });

  test("given: bad answers, should: say what's wrong with each", () => {
    const { problems } = readBookingFormSubmission(
      content,
      read({
        date: ["2026-12-14"],
        guests: ["99"],
        name: [""],
        phone: ["12"],
        service: ["not-an-option"],
        start: ["7pm"],
      }),
      "2026-12-13",
    );

    expect(problems).toEqual({
      date: "tooSoon",
      guests: "outOfRange",
      name: "required",
      phone: "invalid",
      service: "invalid",
      start: "invalid",
    });
  });
});
