import { describe, expect, test } from "vitest";

import type { BookingFormContent, FormQuestion } from "./booking-form";
import {
  fieldMapOf,
  newQuestion,
  publishProblems,
  quoteMapOf,
  readBookingFormSubmission,
  shownItems,
} from "./booking-form";
import {
  BOOKING_FORM_SAMPLE_KEYS,
  bookingFormSample,
} from "./booking-form-samples";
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
    { adjust: null, id: "basic", label: "Basic", productId: "prod-basic" },
    {
      adjust: null,
      id: "premium",
      label: "Premium package",
      productId: "prod-premium",
    },
    { adjust: null, id: "custom", label: "Something else", productId: null },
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
    { adjust: null, id: "red", label: "Red", productId: null },
    { adjust: null, id: "gold", label: "Gold", productId: null },
  ],
});

const content: BookingFormContent = {
  intro: "",
  sections: [
    {
      description: "",
      showIf: null,
      id: "s1",
      questions: [name, phone],
      title: "You",
    },
    {
      description: "",
      showIf: null,
      id: "s2",
      questions: [service, guests, delivery, start, date, colours],
      title: "The job",
    },
  ],
  settings: {
    cautionMinor: 5_000_000,
    closesOn: null,
    outcome: "request",
    priceDisplay: "options",
  },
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
    for (const key of BOOKING_FORM_SAMPLE_KEYS) {
      expect(publishProblems(bookingFormSample(key), new Set())).toEqual([]);
    }
  });

  test("given: gaps, should: name each one", () => {
    const broken: BookingFormContent = {
      ...content,
      sections: [
        {
          description: "",
          showIf: null,
          id: "s",
          questions: [
            q("shortText", { id: "a", label: "", role: "venue" }),
            q("address", { id: "b", role: "venue" }),
            q("choice", {
              id: "c",
              options: [
                { adjust: null, id: "o", label: "Only", productId: "gone" },
              ],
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

function form(
  ...sections: { id: string; questions: FormQuestion[]; showIf?: unknown }[]
): BookingFormContent {
  return {
    intro: "",
    sections: sections.map((section) => ({
      description: "",
      id: section.id,
      questions: section.questions,
      showIf: (section.showIf ??
        null) as BookingFormContent["sections"][number]["showIf"],
      title: "",
    })),
    settings: {
      cautionMinor: null,
      closesOn: null,
      outcome: "request",
      priceDisplay: "options",
    },
    thanks: "",
  };
}
const reader = (values: Record<string, string[]>) => (id: string) =>
  values[id] ?? [];

describe("conditions", () => {
  const venue = q("choice", {
    id: "handover",
    options: [
      { adjust: null, id: "deliver", label: "Delivery", productId: null },
      { adjust: null, id: "collect", label: "Pick-up", productId: null },
    ],
  });
  const address = q("address", {
    id: "address",
    required: true,
    role: "venue",
    showIf: { optionIds: ["deliver"], questionId: "handover" },
  });
  const gate = q("shortText", {
    id: "gate",
    required: true,
    showIf: { optionIds: [], questionId: "address" },
  });
  const content = form(
    { id: "s1", questions: [name, phone, venue, address, gate] },
    {
      id: "s2",
      questions: [q("longText", { id: "extra", required: true })],
      showIf: { optionIds: ["collect"], questionId: "handover" },
    },
  );

  test("given: an answer a question waits for, should: show it, and what depends on it", () => {
    const shown = shownItems(
      content,
      reader({ address: ["12 Allen Avenue"], handover: ["deliver"] }),
    );
    expect([...shown.questions]).toContain("address");
    expect([...shown.questions]).toContain("gate");
    expect([...shown.sections]).toEqual(["s1"]);
  });

  test("given: a hidden question, should: skip it and what depends on it, even if answered", () => {
    const { answers, problems } = readBookingFormSubmission(
      content,
      reader({
        address: ["12 Allen Avenue"],
        extra: ["Ring twice"],
        handover: ["collect"],
        name: ["Tolu"],
        phone: ["0812 874 3495"],
      }),
      "2026-12-14",
    );
    expect(problems).toEqual({});
    expect(answers.map((answer) => answer.itemId)).toEqual([
      "name",
      "phone",
      "handover",
      "extra",
    ]);
  });

  test("given: a shown question left empty, should: still require it", () => {
    const { problems } = readBookingFormSubmission(
      content,
      reader({
        handover: ["deliver"],
        name: ["Tolu"],
        phone: ["0812 874 3495"],
      }),
      "2026-12-14",
    );
    expect(problems).toEqual({ address: "required" });
  });

  test("given: conditions that can't work, should: refuse to publish", () => {
    const later = form({
      id: "s1",
      questions: [
        { ...name, showIf: { optionIds: [], questionId: "phone" } },
        phone,
        q("shortText", {
          id: "x",
          label: "x",
          showIf: { optionIds: ["gone"], questionId: "handover" },
        }),
        venue,
      ],
    });
    expect(
      publishProblems(later, new Set()).map((problem) => problem.code),
    ).toEqual(["conditionalName", "badCondition", "badCondition"]);
  });
});

describe("date ranges", () => {
  const stay = q("dateRange", {
    id: "stay",
    maxDaysAhead: 90,
    maxLength: 5,
    minLength: 2,
    perDay: "nights",
    productId: "prod-night",
    required: true,
    role: "eventDate",
  });
  const content = form({ id: "s1", questions: [name, phone, stay] });
  const base = { name: ["Tolu"], phone: ["0812 874 3495"] };
  const today = "2026-12-14";

  test("given: start and end, should: store both and price each night", () => {
    const { answers, problems } = readBookingFormSubmission(
      content,
      reader({ ...base, stay: ["2026-12-20", "2026-12-23"] }),
      today,
    );
    expect(problems).toEqual({});
    expect(answers.at(-1)).toMatchObject({
      answer: "2026-12-20 → 2026-12-23",
      values: ["2026-12-20", "2026-12-23"],
    });
    const quote = quoteBooking({
      answers,
      eventTime: "",
      map: quoteMapOf(content),
    });
    expect(quote.lines).toMatchObject([
      { productId: "prod-night", quantity: 3 },
    ]);
    expect(fieldMapOf(content).eventDate).toEqual("stay");
  });

  test("given: ranges outside the limits, should: say what's wrong", () => {
    const check = (values: string[], unavailable?: string) =>
      readBookingFormSubmission(content, reader({ ...base, stay: values }), {
        today,
        unavailable: (day) => day === unavailable,
      }).problems.stay;
    expect(check(["2026-12-20", "2026-12-21"])).toEqual("outOfRange");
    expect(check(["2026-12-20", "2026-12-28"])).toEqual("outOfRange");
    expect(check(["2026-12-22", "2026-12-20"])).toEqual("invalid");
    expect(check(["2027-03-20", "2027-03-22"])).toEqual("tooLate");
    expect(check(["2026-12-20", "2026-12-23"], "2026-12-22")).toEqual(
      "unavailable",
    );
    expect(check(["2026-12-20", ""])).toEqual("required");
  });
});

describe("weekday prices and percentage changes", () => {
  const day = q("date", {
    id: "day",
    productId: "prod-weekend",
    role: "eventDate",
    weekdays: [0, 6],
  });
  const plan = q("choice", {
    id: "plan",
    options: [
      {
        adjust: { direction: "discount", percent: 10 },
        id: "member",
        label: "Member",
        productId: null,
      },
      {
        adjust: { direction: "surcharge", percent: 25 },
        id: "rush",
        label: "Rush",
        productId: null,
      },
    ],
  });
  const content = form({
    id: "s1",
    questions: [name, phone, service, day, plan],
  });

  test("given: a weekend date and a member discount, should: add the weekend fee and take 10% off", () => {
    const { answers } = readBookingFormSubmission(
      content,
      reader({
        day: ["2026-12-19"],
        name: ["Tolu"],
        phone: ["0812 874 3495"],
        plan: ["member"],
        service: ["basic"],
      }),
      "2026-12-14",
    );
    const quote = quoteBooking({
      answers,
      eventTime: "",
      map: quoteMapOf(content),
    });
    expect(quote.lines.map((line) => line.productId)).toEqual([
      "prod-basic",
      "prod-weekend",
    ]);
    expect(quote.adjustments).toMatchObject([
      { direction: "discount", percent: 10 },
    ]);
  });

  test("given: a weekday, should: not add the weekend fee", () => {
    const { answers } = readBookingFormSubmission(
      content,
      reader({ day: ["2026-12-16"], name: ["Tolu"], phone: ["0812 874 3495"] }),
      "2026-12-14",
    );
    const quote = quoteBooking({
      answers,
      eventTime: "",
      map: quoteMapOf(content),
    });
    expect(quote.lines).toEqual([]);
  });

  test("given: half-set prices, should: refuse to publish", () => {
    const broken = form({
      id: "s1",
      questions: [
        name,
        phone,
        { ...day, productId: null },
        {
          ...plan,
          options: plan.options.map((option) => ({
            ...option,
            adjust: { direction: "discount" as const, percent: 150 },
          })),
        },
      ],
    });
    expect(
      publishProblems(broken, new Set(["prod-weekend"])).map(
        (problem) => problem.code,
      ),
    ).toEqual(["weekdayPrice", "badAdjustment"]);
  });
});

describe("file answers", () => {
  const photo = q("file", { id: "photo", required: true });
  const content = form({ id: "s1", questions: [name, phone, photo] });
  const base = { name: ["Tolu"], phone: ["0812 874 3495"] };

  test("given: stored files, should: keep their ids and show their names", () => {
    const { answers } = readBookingFormSubmission(
      content,
      reader({ ...base, photo: ["file-1::id.jpg", "file-2::back.pdf"] }),
      "2026-12-14",
    );
    expect(answers.at(-1)).toMatchObject({
      answer: "id.jpg, back.pdf",
      values: ["file-1", "file-2"],
    });
  });

  test("given: too many files, should: refuse them", () => {
    const { problems } = readBookingFormSubmission(
      content,
      reader({ ...base, photo: ["a::1", "b::2", "c::3", "d::4"] }),
      "2026-12-14",
    );
    expect(problems).toEqual({ photo: "tooManyFiles" });
  });
});
