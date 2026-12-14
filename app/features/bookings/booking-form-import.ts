import type {
  BookingField,
  BookingFieldMap,
  BookingQuestion,
} from "./booking-fields";
import type {
  BookingFormContent,
  FormOption,
  FormQuestion,
  QuestionType,
} from "./booking-form";
import {
  DEFAULT_FORM_SETTINGS,
  MAX_LABEL_LENGTH,
  MAX_OPTIONS,
  MAX_QUESTIONS,
  newOption,
  newQuestion,
  newSection,
} from "./booking-form";
import type { QuoteMap } from "./booking-quote";

/**
 * Turns a connected form (a Google Form CollectAm has been receiving) into
 * a draft booking form: its questions in order, what each answer means, and
 * the prices already set up for it. A connected form only tells CollectAm
 * its questions' wording, so each question's type is read from its role, or
 * guessed from the answers customers gave. The business checks the draft in
 * the builder before publishing.
 */

const ROLE_QUESTION_TYPE: Record<BookingField, QuestionType> = {
  address: "address",
  company: "shortText",
  customerName: "shortText",
  email: "email",
  endDate: "date",
  endTime: "time",
  eventDate: "date",
  eventTime: "time",
  package: "choice",
  phone: "phone",
  venue: "address",
};

const REQUIRED_ROLES: ReadonlySet<BookingField> = new Set([
  "customerName",
  "phone",
]);

/** Choices a business offers are answered again and again. */
const MAX_GUESSED_OPTIONS = 12;

/** A question's type, from the answers customers gave it. */
export function guessQuestionType(answers: readonly string[]): QuestionType {
  const values = answers.map((answer) => answer.trim()).filter(Boolean);
  if (values.length === 0) return "shortText";
  const all = (pattern: RegExp) => values.every((value) => pattern.test(value));
  if (all(/^(yes|no)$/i)) return "yesNo";
  if (all(/^\d{1,4}$/)) return "number";
  if (all(/^\d{4}-\d{2}-\d{2}$/)) return "date";
  if (all(/^([01]?\d|2[0-3]):[0-5]\d$/)) return "time";
  if (values.some((value) => value.length > 120)) return "longText";
  const distinct = new Set(values.map((value) => value.toLowerCase()));
  if (
    distinct.size >= 2 &&
    distinct.size <= MAX_GUESSED_OPTIONS &&
    values.length >= distinct.size * 2
  ) {
    return "choice";
  }
  return "shortText";
}

/** The answers given most, first, each once. */
function commonAnswers(answers: readonly string[]) {
  const counts = new Map<string, { label: string; count: number }>();
  for (const answer of answers) {
    const label = answer.trim();
    if (!label) continue;
    const key = label.toLowerCase();
    const entry = counts.get(key);
    counts.set(key, { count: (entry?.count ?? 0) + 1, label });
  }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count)
    .map((entry) => entry.label);
}

function optionsFor(
  itemId: string,
  answers: readonly string[],
  quoteMap: QuoteMap,
): FormOption[] {
  const priced = quoteMap.rules.flatMap((rule) =>
    rule.kind === "answer" && rule.itemId === itemId ? [rule] : [],
  );
  const labels = commonAnswers(answers).slice(0, MAX_GUESSED_OPTIONS);
  for (const rule of priced) {
    const text = rule.text.trim().toLowerCase();
    if (text && !labels.some((label) => label.toLowerCase().includes(text))) {
      labels.push(rule.text.trim());
    }
  }
  const options = labels.slice(0, MAX_OPTIONS).map((label) => {
    const lower = label.toLowerCase();
    const rule = priced.find(
      (entry) =>
        entry.text.trim() && lower.includes(entry.text.trim().toLowerCase()),
    );
    return {
      ...newOption(label.slice(0, MAX_LABEL_LENGTH)),
      productId: rule?.productId ?? null,
    };
  });
  // A choice needs two options to publish; leave ones to fill in.
  while (options.length < 2) {
    options.push(newOption(`Option ${options.length + 1}`));
  }
  return options;
}

export function formFromConnectedForm({
  questions,
  fieldMap,
  quoteMap,
  answers,
}: {
  questions: readonly BookingQuestion[];
  fieldMap: BookingFieldMap;
  quoteMap: QuoteMap;
  /** Past answers to each question, by its item id. */
  answers: ReadonlyMap<string, readonly string[]>;
}): BookingFormContent {
  const roleOf = new Map<string, BookingField>();
  for (const [role, itemId] of Object.entries(fieldMap) as [
    BookingField,
    string | undefined,
  ][]) {
    if (itemId && !roleOf.has(itemId)) roleOf.set(itemId, role);
  }
  const counted = new Map(
    quoteMap.rules.flatMap((rule) =>
      rule.kind === "count" ? [[rule.itemId, rule.productId] as const] : [],
    ),
  );
  const after = quoteMap.rules.find((rule) => rule.kind === "after");

  const converted = questions.slice(0, MAX_QUESTIONS).map((source) => {
    const given = answers.get(source.itemId) ?? [];
    const role = roleOf.get(source.itemId) ?? null;
    const counts = counted.get(source.itemId) ?? null;
    const type: QuestionType = role
      ? ROLE_QUESTION_TYPE[role]
      : counts
        ? "number"
        : guessQuestionType(given);
    const question: FormQuestion = {
      ...newQuestion(type),
      label: source.question.trim().slice(0, MAX_LABEL_LENGTH),
      required: role !== null && REQUIRED_ROLES.has(role),
      role,
    };
    if (type === "choice") {
      question.options = optionsFor(source.itemId, given, quoteMap);
    }
    if (type === "number") {
      question.productId = counts;
    }
    if (role === "eventTime" && after?.kind === "after") {
      question.afterTime = after.time;
      question.productId = after.productId;
    }
    return question;
  });

  return {
    intro: "",
    sections: [{ ...newSection(), questions: converted }],
    settings: { ...DEFAULT_FORM_SETTINGS, cautionMinor: quoteMap.cautionMinor },
    thanks: "Thanks! We've received your request and will be in touch shortly.",
  };
}
