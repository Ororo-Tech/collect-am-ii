import { createId } from "@paralleldrive/cuid2";
import { z } from "zod";

import type {
  BookingAnswer,
  BookingField,
  BookingFieldMap,
} from "./booking-fields";
import { BOOKING_FIELDS } from "./booking-fields";
import type { QuoteMap, QuoteRule } from "./booking-quote";
import { MAX_QUOTE_RULES } from "./booking-quote";
import { normalizePhone } from "~/features/customers/phone";

z.config({ jitless: true });

/**
 * Booking forms built in CollectAm: what a form is made of, the checks it
 * must pass to be published, how publishing turns its questions into the
 * field map and pricing rules every connected form has, and how a customer's
 * submission becomes the answers a booking stores. Shared by the builder, the
 * public form and the server. Nothing here knows about any one trade.
 */

export const QUESTION_TYPES = [
  "shortText",
  "longText",
  "choice",
  "checkboxes",
  "number",
  "yesNo",
  "date",
  "time",
  "phone",
  "email",
  "address",
] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

/** The question types each role can sit on. */
export const ROLE_TYPES: Record<BookingField, readonly QuestionType[]> = {
  customerName: ["shortText"],
  email: ["email"],
  eventDate: ["date"],
  eventTime: ["time"],
  package: ["choice"],
  phone: ["phone"],
  venue: ["address", "shortText", "longText"],
};

/** Question types whose answers are picked from options. */
export const CHOICE_TYPES: ReadonlySet<QuestionType> = new Set([
  "choice",
  "checkboxes",
]);

export const MAX_SECTIONS = 20;
export const MAX_QUESTIONS = 80;
export const MAX_OPTIONS = 30;
export const MAX_LABEL_LENGTH = 300;
export const MAX_HELP_LENGTH = 500;
export const MAX_INTRO_LENGTH = 2000;
export const MAX_SHORT_ANSWER = 300;
export const MAX_LONG_ANSWER = 5000;
export const MAX_NUMBER_ANSWER = 1000;

export type FormOption = {
  id: string;
  label: string;
  /** Choosing this option adds one of the product to the booking. */
  productId: string | null;
};

export type FormQuestion = {
  id: string;
  type: QuestionType;
  label: string;
  help: string;
  required: boolean;
  /** What the answer means to CollectAm: the customer's name, the date… */
  role: BookingField | null;
  /** Choice and checkboxes. */
  options: FormOption[];
  /**
   * Number: adds that many of the product. Yes / No: Yes adds one. Time:
   * one is added when the time is at or after `afterTime`.
   */
  productId: string | null;
  /** Time questions marked as the start time: "19:00". */
  afterTime: string | null;
  /** Number questions. */
  min: number | null;
  max: number | null;
  /** Date questions: the earliest date is this many days from today. */
  minDaysAhead: number | null;
};

export type FormSection = {
  id: string;
  title: string;
  description: string;
  questions: FormQuestion[];
};

export type FormSettings = {
  /** A refundable caution added to every booking, in minor units. */
  cautionMinor: number | null;
};

export type BookingFormContent = {
  intro: string;
  /** Shown after Submit. */
  thanks: string;
  sections: FormSection[];
  settings: FormSettings;
};

/** A published form as customers see it. */
export type PublishedBookingForm = BookingFormContent & { title: string };

export const newFormItemId = () => createId().slice(0, 12);

export function newQuestion(type: QuestionType): FormQuestion {
  return {
    afterTime: null,
    help: "",
    id: newFormItemId(),
    label: "",
    max: type === "number" ? 10 : null,
    min: type === "number" ? 0 : null,
    minDaysAhead: null,
    options: CHOICE_TYPES.has(type)
      ? [
          { id: newFormItemId(), label: "", productId: null },
          { id: newFormItemId(), label: "", productId: null },
        ]
      : [],
    productId: null,
    required: false,
    role: null,
    type,
  };
}

export function newSection(title = ""): FormSection {
  return { description: "", id: newFormItemId(), questions: [], title };
}

export const EMPTY_FORM_CONTENT: BookingFormContent = {
  intro: "",
  sections: [],
  settings: { cautionMinor: null },
  thanks: "",
};

const id = z.string().trim().min(1).max(64);
const text = (max: number) => z.string().max(max).default("");
const clock = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
  .nullable()
  .default(null);

const questionSchema = z.object({
  afterTime: clock,
  help: text(MAX_HELP_LENGTH),
  id,
  label: text(MAX_LABEL_LENGTH),
  max: z.number().int().min(0).max(MAX_NUMBER_ANSWER).nullable().default(null),
  min: z.number().int().min(0).max(MAX_NUMBER_ANSWER).nullable().default(null),
  minDaysAhead: z.number().int().min(0).max(365).nullable().default(null),
  options: z
    .array(
      z.object({
        id,
        label: text(MAX_LABEL_LENGTH),
        productId: id.nullable().default(null),
      }),
    )
    .max(MAX_OPTIONS)
    .default([]),
  productId: id.nullable().default(null),
  required: z.boolean().default(false),
  role: z.enum(BOOKING_FIELDS).nullable().default(null),
  type: z.enum(QUESTION_TYPES),
});

/** A form as the builder saves it. Lenient: publishing does the real checks. */
export const bookingFormContentSchema = z
  .object({
    intro: text(MAX_INTRO_LENGTH),
    sections: z
      .array(
        z.object({
          description: text(MAX_HELP_LENGTH),
          id,
          questions: z.array(questionSchema).max(MAX_QUESTIONS).default([]),
          title: text(MAX_LABEL_LENGTH),
        }),
      )
      .max(MAX_SECTIONS)
      .default([]),
    settings: z
      .object({
        cautionMinor: z
          .number()
          .int()
          .positive()
          .max(100_000_000_000)
          .nullable()
          .default(null),
      })
      .default({ cautionMinor: null }),
    thanks: text(MAX_INTRO_LENGTH),
  })
  .refine(
    (content) =>
      content.sections.reduce((sum, s) => sum + s.questions.length, 0) <=
      MAX_QUESTIONS,
    { message: "tooManyQuestions" },
  );

/** Reads stored form content, or an empty form when it isn't one. */
export function parseBookingFormContent(value: unknown): BookingFormContent {
  const parsed = bookingFormContentSchema.safeParse(value);
  return parsed.success ? parsed.data : EMPTY_FORM_CONTENT;
}

export function allQuestions(content: { sections: FormSection[] }) {
  return content.sections.flatMap((section) => section.questions);
}

/** Why a form can't be published yet. */
export type PublishProblem = {
  code:
    | "noQuestions"
    | "noName"
    | "noContact"
    | "duplicateRole"
    | "roleType"
    | "emptyLabel"
    | "tooFewOptions"
    | "emptyOption"
    | "missingProduct"
    | "nightFee"
    | "tooManyPrices";
  questionId?: string;
};

/**
 * What stands between the form and publishing. `productIds` are the
 * organization's products that aren't archived.
 */
export function publishProblems(
  content: BookingFormContent,
  productIds: ReadonlySet<string>,
): PublishProblem[] {
  const problems: PublishProblem[] = [];
  const questions = allQuestions(content);
  if (questions.length === 0) {
    return [{ code: "noQuestions" }];
  }
  const roles = new Map<BookingField, string>();
  for (const question of questions) {
    const at = { questionId: question.id };
    if (!question.label.trim()) problems.push({ code: "emptyLabel", ...at });
    if (question.role) {
      if (roles.has(question.role)) {
        problems.push({ code: "duplicateRole", ...at });
      }
      roles.set(question.role, question.id);
      if (!ROLE_TYPES[question.role].includes(question.type)) {
        problems.push({ code: "roleType", ...at });
      }
    }
    if (CHOICE_TYPES.has(question.type)) {
      if (question.options.length < 2) {
        problems.push({ code: "tooFewOptions", ...at });
      }
      if (question.options.some((option) => !option.label.trim())) {
        problems.push({ code: "emptyOption", ...at });
      }
    }
    const linked = [
      question.productId,
      ...question.options.map((option) => option.productId),
    ].filter((value): value is string => Boolean(value));
    if (linked.some((productId) => !productIds.has(productId))) {
      problems.push({ code: "missingProduct", ...at });
    }
    if (
      question.type === "time" &&
      (Boolean(question.afterTime) !== Boolean(question.productId) ||
        (question.afterTime && question.role !== "eventTime"))
    ) {
      problems.push({ code: "nightFee", ...at });
    }
  }
  if (!roles.has("customerName")) problems.push({ code: "noName" });
  if (!roles.has("phone") && !roles.has("email")) {
    problems.push({ code: "noContact" });
  }
  if (quoteRulesOf(content).length > MAX_QUOTE_RULES) {
    problems.push({ code: "tooManyPrices" });
  }
  return problems;
}

/** Which question holds each detail, from the questions' roles. */
export function fieldMapOf(content: BookingFormContent): BookingFieldMap {
  return Object.fromEntries(
    allQuestions(content).flatMap((question) =>
      question.role ? [[question.role, question.id]] : [],
    ),
  );
}

/** The questions, as a connected form lists the ones it has seen. */
export function questionsOf(content: BookingFormContent) {
  return allQuestions(content).map((question) => ({
    itemId: question.id,
    question: question.label.trim(),
  }));
}

function quoteRulesOf(content: BookingFormContent): QuoteRule[] {
  return allQuestions(content).flatMap((question): QuoteRule[] => {
    if (CHOICE_TYPES.has(question.type)) {
      return question.options.flatMap((option) =>
        option.productId
          ? [
              {
                itemId: question.id,
                kind: "answer" as const,
                optionId: option.id,
                productId: option.productId,
                text: option.label.trim(),
              },
            ]
          : [],
      );
    }
    if (!question.productId) return [];
    switch (question.type) {
      case "number":
        return [
          { itemId: question.id, kind: "count", productId: question.productId },
        ];
      case "yesNo":
        return [
          {
            itemId: question.id,
            kind: "answer",
            optionId: "yes",
            productId: question.productId,
            text: "Yes",
          },
        ];
      case "time":
        return question.afterTime
          ? [
              {
                kind: "after",
                productId: question.productId,
                time: question.afterTime,
              },
            ]
          : [];
      default:
        return [];
    }
  });
}

/** The pricing rules the form's prices add up to. */
export function quoteMapOf(content: BookingFormContent): QuoteMap {
  return {
    cautionMinor: content.settings.cautionMinor,
    rules: quoteRulesOf(content),
  };
}

/** Why an answer was refused. */
export type AnswerProblem =
  | "required"
  | "invalid"
  | "tooLong"
  | "tooSoon"
  | "outOfRange";

/** "2026-12-19" for today in Lagos, where most businesses are. */
export function todayInLagos(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(
    now,
  );
}

function addDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

/** The earliest date a date question accepts. */
export function earliestDate(question: FormQuestion, today: string) {
  return addDays(today, question.minDaysAhead ?? 0);
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;

function readAnswer(
  question: FormQuestion,
  raw: string[],
  today: string,
): { answer: string; values?: string[] } | AnswerProblem | null {
  const values = raw.map((value) => value.trim()).filter(Boolean);
  const [first = ""] = values;
  if (values.length === 0) {
    return question.required ? "required" : null;
  }
  switch (question.type) {
    case "shortText":
      return first.length > MAX_SHORT_ANSWER ? "tooLong" : { answer: first };
    case "longText":
    case "address":
      return first.length > MAX_LONG_ANSWER ? "tooLong" : { answer: first };
    case "choice": {
      const option = question.options.find((entry) => entry.id === first);
      return option ? { answer: option.label, values: [option.id] } : "invalid";
    }
    case "checkboxes": {
      const chosen = question.options.filter((entry) =>
        values.includes(entry.id),
      );
      if (chosen.length !== new Set(values).size) return "invalid";
      return {
        answer: chosen.map((entry) => entry.label).join(", "),
        values: chosen.map((entry) => entry.id),
      };
    }
    case "number": {
      if (!/^\d+$/.test(first)) return "invalid";
      const number = Number(first);
      const min = question.min ?? 0;
      const max = question.max ?? MAX_NUMBER_ANSWER;
      return number < min || number > max
        ? "outOfRange"
        : { answer: String(number) };
    }
    case "yesNo":
      return first === "yes" || first === "no"
        ? { answer: first === "yes" ? "Yes" : "No", values: [first] }
        : "invalid";
    case "date":
      if (!DATE.test(first) || Number.isNaN(Date.parse(first))) {
        return "invalid";
      }
      return first < earliestDate(question, today)
        ? "tooSoon"
        : { answer: first };
    case "time":
      return CLOCK.test(first) ? { answer: first } : "invalid";
    case "phone":
      return normalizePhone(first) ? { answer: first } : "invalid";
    case "email":
      return z.email().safeParse(first).success
        ? { answer: first.toLowerCase() }
        : "invalid";
  }
}

/**
 * A customer's submission, checked against the form they answered. `read`
 * gives the raw values sent for a question (several for checkboxes).
 * Answers come back in the shape every booking stores; questions left
 * empty are left out.
 */
export function readBookingFormSubmission(
  content: BookingFormContent,
  read: (questionId: string) => string[],
  today = todayInLagos(),
): { answers: BookingAnswer[]; problems: Record<string, AnswerProblem> } {
  const answers: BookingAnswer[] = [];
  const problems: Record<string, AnswerProblem> = {};
  for (const question of allQuestions(content)) {
    const result = readAnswer(question, read(question.id), today);
    if (result === null) continue;
    if (typeof result === "string") {
      problems[question.id] = result;
      continue;
    }
    answers.push({
      itemId: question.id,
      question: question.label.trim(),
      ...result,
    });
  }
  return { answers, problems };
}

/** The form field a question's answer is sent in. */
export const answerFieldName = (questionId: string) => `q.${questionId}`;
