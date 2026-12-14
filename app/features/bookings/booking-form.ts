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
 * public form and the server. Nothing here knows about any one trade: a
 * business describes its own with roles, prices, conditions and dates.
 */

export const QUESTION_TYPES = [
  "shortText",
  "longText",
  "choice",
  "checkboxes",
  "number",
  "yesNo",
  "date",
  "dateRange",
  "time",
  "phone",
  "email",
  "address",
  "file",
] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

/** The question types each role can sit on. */
export const ROLE_TYPES: Record<BookingField, readonly QuestionType[]> = {
  address: ["address", "longText", "shortText"],
  company: ["shortText"],
  customerName: ["shortText"],
  email: ["email"],
  endDate: ["date"],
  endTime: ["time"],
  eventDate: ["date", "dateRange"],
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

/** Question types a condition can look at an option of. */
export const CONDITION_TYPES: ReadonlySet<QuestionType> = new Set([
  "choice",
  "checkboxes",
  "yesNo",
]);

/** The options a Yes / No question answers with. */
export const YES_NO_OPTIONS = ["yes", "no"] as const;

export const MAX_SECTIONS = 20;
export const MAX_QUESTIONS = 80;
export const MAX_OPTIONS = 30;
export const MAX_LABEL_LENGTH = 300;
export const MAX_HELP_LENGTH = 500;
export const MAX_INTRO_LENGTH = 2000;
export const MAX_SHORT_ANSWER = 300;
export const MAX_LONG_ANSWER = 5000;
export const MAX_NUMBER_ANSWER = 1000;
export const MAX_FILES_PER_QUESTION = 3;
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const FILE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
] as const;

/**
 * Show a question or section only when an earlier question was answered
 * with one of `optionIds` (an option's id, or "yes" / "no"), or, with no
 * option ids, was answered at all.
 */
export type FormCondition = { questionId: string; optionIds: string[] };

/** A percentage taken off, or added to, the booking's priced lines. */
export type FormAdjustment = {
  percent: number;
  direction: "discount" | "surcharge";
};

export type FormOption = {
  id: string;
  label: string;
  /** Choosing this option adds one of the product to the booking. */
  productId: string | null;
  /** Choosing this option changes the price of the booking's lines. */
  adjust: FormAdjustment | null;
};

export type FormQuestion = {
  id: string;
  type: QuestionType;
  label: string;
  help: string;
  required: boolean;
  /** What the answer means to CollectAm: the customer's name, the date… */
  role: BookingField | null;
  showIf: FormCondition | null;
  /** Choice and checkboxes. */
  options: FormOption[];
  /**
   * Number: adds that many of the product. Yes / No: Yes adds one. Time:
   * one is added when the time is at or after `afterTime`. Date: one is
   * added on the chosen `weekdays`. Date range: one a day (or night).
   */
  productId: string | null;
  /** Time questions marked as the start time: "19:00". */
  afterTime: string | null;
  /** Date questions: the days of the week (0 = Sunday) that add the product. */
  weekdays: number[];
  /** Date ranges: count days (both ends) or nights. */
  perDay: "days" | "nights";
  /** Number questions. */
  min: number | null;
  max: number | null;
  /** Date and date range questions: how near and how far ahead. */
  minDaysAhead: number | null;
  maxDaysAhead: number | null;
  /** Date ranges: the shortest and longest stay, in days (or nights). */
  minLength: number | null;
  maxLength: number | null;
};

export type FormSection = {
  id: string;
  title: string;
  description: string;
  showIf: FormCondition | null;
  questions: FormQuestion[];
};

/** What customers see of the prices. */
export const PRICE_DISPLAYS = ["none", "options", "estimate"] as const;
export type PriceDisplay = (typeof PRICE_DISPLAYS)[number];

/**
 * How far a response goes on its own, through the form's workflow:
 * - `request`: it waits in the inbox for someone to look at it;
 * - `draft`: the deal starts with its first document drafted, for the
 *   business to check and send;
 * - `startDeal`: the deal starts and its first document is sent, and the
 *   customer goes on to it from the thank-you page.
 * Payment is never an outcome: it's the workflow's payment step.
 */
export const FORM_OUTCOMES = ["request", "draft", "startDeal"] as const;
export type FormOutcome = (typeof FORM_OUTCOMES)[number];

export type FormSettings = {
  /** A refundable caution added to every booking, in minor units. */
  cautionMinor: number | null;
  priceDisplay: PriceDisplay;
  /** The form stops taking responses from this day: "2027-01-31". */
  closesOn: string | null;
  outcome: FormOutcome;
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

export function newOption(label = ""): FormOption {
  return { adjust: null, id: newFormItemId(), label, productId: null };
}

export function newQuestion(type: QuestionType): FormQuestion {
  return {
    afterTime: null,
    help: "",
    id: newFormItemId(),
    label: "",
    max: type === "number" ? 10 : null,
    maxDaysAhead: null,
    maxLength: null,
    min: type === "number" ? 0 : null,
    minDaysAhead: null,
    minLength: null,
    options: CHOICE_TYPES.has(type) ? [newOption(), newOption()] : [],
    perDay: "days",
    productId: null,
    required: false,
    role: null,
    showIf: null,
    type,
    weekdays: [],
  };
}

export function newSection(title = ""): FormSection {
  return {
    description: "",
    id: newFormItemId(),
    questions: [],
    showIf: null,
    title,
  };
}

export const DEFAULT_FORM_SETTINGS: FormSettings = {
  cautionMinor: null,
  closesOn: null,
  outcome: "request",
  priceDisplay: "options",
};

export const EMPTY_FORM_CONTENT: BookingFormContent = {
  intro: "",
  sections: [],
  settings: DEFAULT_FORM_SETTINGS,
  thanks: "",
};

const id = z.string().trim().min(1).max(64);
const text = (max: number) => z.string().max(max).default("");
const clock = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
  .nullable()
  .default(null);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const count = (max: number) =>
  z.number().int().min(0).max(max).nullable().default(null);

const conditionSchema = z
  .object({
    optionIds: z.array(id).max(MAX_OPTIONS).default([]),
    questionId: id,
  })
  .nullable()
  .default(null);

const questionSchema = z.object({
  afterTime: clock,
  help: text(MAX_HELP_LENGTH),
  id,
  label: text(MAX_LABEL_LENGTH),
  max: count(MAX_NUMBER_ANSWER),
  maxDaysAhead: count(730),
  maxLength: count(365),
  min: count(MAX_NUMBER_ANSWER),
  minDaysAhead: count(365),
  minLength: count(365),
  options: z
    .array(
      z.object({
        adjust: z
          .object({
            direction: z.enum(["discount", "surcharge"]),
            percent: z.number().min(0).max(100),
          })
          .nullable()
          .default(null),
        id,
        label: text(MAX_LABEL_LENGTH),
        productId: id.nullable().default(null),
      }),
    )
    .max(MAX_OPTIONS)
    .default([]),
  perDay: z.enum(["days", "nights"]).default("days"),
  productId: id.nullable().default(null),
  required: z.boolean().default(false),
  role: z.enum(BOOKING_FIELDS).nullable().default(null),
  showIf: conditionSchema,
  type: z.enum(QUESTION_TYPES),
  weekdays: z.array(z.number().int().min(0).max(6)).max(7).default([]),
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
          showIf: conditionSchema,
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
        closesOn: day.nullable().default(null),
        outcome: z.enum(FORM_OUTCOMES).default("request"),
        priceDisplay: z.enum(PRICE_DISPLAYS).default("options"),
      })
      .default(DEFAULT_FORM_SETTINGS),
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

/** The questions that come before each question and section, in order. */
export function questionsBefore(content: BookingFormContent) {
  const before = new Map<string, FormQuestion[]>();
  const seen: FormQuestion[] = [];
  for (const section of content.sections) {
    before.set(section.id, [...seen]);
    for (const question of section.questions) {
      before.set(question.id, [...seen]);
      seen.push(question);
    }
  }
  return before;
}

/** The option ids a condition can pick from on a question. */
export function conditionOptions(question: FormQuestion) {
  return question.type === "yesNo"
    ? YES_NO_OPTIONS.map((value) => ({ id: value, label: value }))
    : question.options.map((option) => ({
        id: option.id,
        label: option.label,
      }));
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
    | "weekdayPrice"
    | "badAdjustment"
    | "badRange"
    | "badCondition"
    | "conditionalName"
    | "outcomeNeedsWorkflow"
    | "outcomeNeedsPrices"
    | "tooManyPrices";
  questionId?: string;
};

function conditionIsValid(
  condition: FormCondition,
  earlier: readonly FormQuestion[],
) {
  const target = earlier.find(
    (question) => question.id === condition.questionId,
  );
  if (!target) return false;
  if (condition.optionIds.length === 0) return true;
  if (!CONDITION_TYPES.has(target.type)) return false;
  const ids = new Set(conditionOptions(target).map((option) => option.id));
  return condition.optionIds.every((optionId) => ids.has(optionId));
}

/**
 * What stands between the form and publishing. `productIds` are the
 * organization's products that aren't archived; `hasWorkflow` says whether
 * the form has a workflow its responses follow.
 */
export function publishProblems(
  content: BookingFormContent,
  productIds: ReadonlySet<string>,
  { hasWorkflow = true }: { hasWorkflow?: boolean } = {},
): PublishProblem[] {
  const problems: PublishProblem[] = [];
  const questions = allQuestions(content);
  if (questions.length === 0) {
    return [{ code: "noQuestions" }];
  }
  const before = questionsBefore(content);
  const roles = new Map<BookingField, string>();
  for (const section of content.sections) {
    if (
      section.showIf &&
      !conditionIsValid(section.showIf, before.get(section.id) ?? [])
    ) {
      problems.push({
        code: "badCondition",
        questionId: section.questions[0]?.id,
      });
    }
    for (const question of section.questions) {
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
        if (
          question.role === "customerName" &&
          (question.showIf || section.showIf)
        ) {
          problems.push({ code: "conditionalName", ...at });
        }
      }
      if (
        question.showIf &&
        !conditionIsValid(question.showIf, before.get(question.id) ?? [])
      ) {
        problems.push({ code: "badCondition", ...at });
      }
      if (CHOICE_TYPES.has(question.type)) {
        if (question.options.length < 2) {
          problems.push({ code: "tooFewOptions", ...at });
        }
        if (question.options.some((option) => !option.label.trim())) {
          problems.push({ code: "emptyOption", ...at });
        }
        if (
          question.options.some(
            (option) =>
              option.adjust &&
              (option.adjust.percent <= 0 || option.adjust.percent > 100),
          )
        ) {
          problems.push({ code: "badAdjustment", ...at });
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
      if (
        question.type === "date" &&
        question.weekdays.length > 0 !== Boolean(question.productId)
      ) {
        problems.push({ code: "weekdayPrice", ...at });
      }
      if (
        (question.type === "date" || question.type === "dateRange") &&
        ((question.minDaysAhead !== null &&
          question.maxDaysAhead !== null &&
          question.minDaysAhead > question.maxDaysAhead) ||
          (question.minLength !== null &&
            question.maxLength !== null &&
            question.minLength > question.maxLength))
      ) {
        problems.push({ code: "badRange", ...at });
      }
    }
  }
  if (!roles.has("customerName")) problems.push({ code: "noName" });
  if (!roles.has("phone") && !roles.has("email")) {
    problems.push({ code: "noContact" });
  }
  const rules = quoteRulesOf(content);
  if (rules.length > MAX_QUOTE_RULES) {
    problems.push({ code: "tooManyPrices" });
  }
  // A deal started on its own needs a workflow to follow and lines to bill.
  if (content.settings.outcome !== "request") {
    if (!hasWorkflow) problems.push({ code: "outcomeNeedsWorkflow" });
    if (!rules.some((rule) => "productId" in rule)) {
      problems.push({ code: "outcomeNeedsPrices" });
    }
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
      return question.options.flatMap((option): QuoteRule[] => [
        ...(option.productId
          ? [
              {
                itemId: question.id,
                kind: "answer" as const,
                optionId: option.id,
                productId: option.productId,
                text: option.label.trim(),
              },
            ]
          : []),
        ...(option.adjust && option.adjust.percent > 0
          ? [
              {
                direction: option.adjust.direction,
                itemId: question.id,
                kind: "adjust" as const,
                optionId: option.id,
                percent: option.adjust.percent,
                text: option.label.trim(),
              },
            ]
          : []),
      ]);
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
      case "date":
        return question.weekdays.length > 0
          ? [
              {
                itemId: question.id,
                kind: "weekday",
                productId: question.productId,
                weekdays: [...question.weekdays].sort(),
              },
            ]
          : [];
      case "dateRange":
        return [
          {
            count: question.perDay,
            itemId: question.id,
            kind: "perDay",
            productId: question.productId,
          },
        ];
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
  | "tooLate"
  | "unavailable"
  | "outOfRange"
  | "tooManyFiles";

/** "2026-12-19" for today in Lagos, where most businesses are. */
export function todayInLagos(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(
    now,
  );
}

export function addDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

/** Days from one "YYYY-MM-DD" to another. */
export function daysBetween(from: string, to: string) {
  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
      86_400_000,
  );
}

/** The earliest date a date question accepts. */
export function earliestDate(question: FormQuestion, today: string) {
  return addDays(today, question.minDaysAhead ?? 0);
}

/** The latest date a date question accepts, or null for no limit. */
export function latestDate(question: FormQuestion, today: string) {
  return question.maxDaysAhead === null
    ? null
    : addDays(today, question.maxDaysAhead);
}

/** The days a date range covers, both ends included. */
export function daysInRange(start: string, end: string) {
  const days: string[] = [];
  for (let at = start; at <= end && days.length < 400; at = addDays(at, 1)) {
    days.push(at);
  }
  return days;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;
const isDate = (value: string) =>
  DATE.test(value) && !Number.isNaN(Date.parse(value));

/** A file a customer sent, as the server passes it in: "<id>::<name>". */
export const fileToken = (fileId: string, name: string) => `${fileId}::${name}`;

export type SubmissionContext = {
  today: string;
  /** True for a day that's closed or fully booked. */
  unavailable?: (day: string) => boolean;
};

function checkDay(
  question: FormQuestion,
  date: string,
  { today, unavailable }: SubmissionContext,
): AnswerProblem | null {
  if (date < earliestDate(question, today)) return "tooSoon";
  const latest = latestDate(question, today);
  if (latest && date > latest) return "tooLate";
  if (unavailable?.(date)) return "unavailable";
  return null;
}

function readAnswer(
  question: FormQuestion,
  raw: string[],
  context: SubmissionContext,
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
    case "date": {
      if (!isDate(first)) return "invalid";
      return checkDay(question, first, context) ?? { answer: first };
    }
    case "dateRange": {
      const [start = "", end = ""] = raw.map((value) => value.trim());
      if (!start || !end)
        return question.required || start || end ? "required" : null;
      if (!isDate(start) || !isDate(end) || end < start) return "invalid";
      const length =
        daysBetween(start, end) + (question.perDay === "days" ? 1 : 0);
      if (
        (question.minLength !== null && length < question.minLength) ||
        (question.maxLength !== null && length > question.maxLength)
      ) {
        return "outOfRange";
      }
      const startProblem = checkDay(question, start, {
        ...context,
        unavailable: undefined,
      });
      if (startProblem) return startProblem;
      const latest = latestDate(question, context.today);
      if (latest && end > latest) return "tooLate";
      if (daysInRange(start, end).some((at) => context.unavailable?.(at))) {
        return "unavailable";
      }
      return { answer: `${start} → ${end}`, values: [start, end] };
    }
    case "time":
      return CLOCK.test(first) ? { answer: first } : "invalid";
    case "phone":
      return normalizePhone(first) ? { answer: first } : "invalid";
    case "email":
      return z.email().safeParse(first).success
        ? { answer: first.toLowerCase() }
        : "invalid";
    case "file": {
      if (values.length > MAX_FILES_PER_QUESTION) return "tooManyFiles";
      const files = values.map((value) => {
        const [fileId = "", ...name] = value.split("::");
        return { fileId, name: name.join("::") || fileId };
      });
      if (files.some((file) => !file.fileId)) return "invalid";
      return {
        answer: files.map((file) => file.name).join(", "),
        values: files.map((file) => file.fileId),
      };
    }
  }
}

/** Whether a condition holds for the answers so far. */
export function conditionHolds(
  condition: FormCondition | null,
  valuesOf: (questionId: string) => string[],
) {
  if (!condition) return true;
  const values = valuesOf(condition.questionId)
    .map((value) => value.trim())
    .filter(Boolean);
  if (condition.optionIds.length === 0) return values.length > 0;
  return values.some((value) => condition.optionIds.includes(value));
}

/**
 * The sections and questions a customer sees for these answers: those whose
 * condition holds. A question hidden by its condition counts as not
 * answered, so anything that depends on it is hidden too.
 */
export function shownItems(
  content: BookingFormContent,
  read: (questionId: string) => string[],
) {
  const sections = new Set<string>();
  const questions = new Set<string>();
  const valuesOf = (questionId: string) =>
    questions.has(questionId) ? read(questionId) : [];
  for (const section of content.sections) {
    if (!conditionHolds(section.showIf, valuesOf)) continue;
    sections.add(section.id);
    for (const question of section.questions) {
      if (conditionHolds(question.showIf, valuesOf)) questions.add(question.id);
    }
  }
  return { questions, sections };
}

/** The questions a customer sees for these answers. */
export function shownQuestionIds(
  content: BookingFormContent,
  read: (questionId: string) => string[],
) {
  return shownItems(content, read).questions;
}

/**
 * A customer's submission, checked against the form they answered. `read`
 * gives the raw values sent for a question (several for checkboxes, start
 * and end for a date range). Hidden questions are skipped and never
 * required. Answers come back in the shape every booking stores; questions
 * left empty are left out.
 */
export function readBookingFormSubmission(
  content: BookingFormContent,
  read: (questionId: string) => string[],
  context: SubmissionContext | string = todayInLagos(),
): { answers: BookingAnswer[]; problems: Record<string, AnswerProblem> } {
  const options: SubmissionContext =
    typeof context === "string" ? { today: context } : context;
  const answers: BookingAnswer[] = [];
  const problems: Record<string, AnswerProblem> = {};
  const shown = shownQuestionIds(content, read);
  for (const question of allQuestions(content)) {
    if (!shown.has(question.id)) continue;
    const result = readAnswer(question, read(question.id), options);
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
