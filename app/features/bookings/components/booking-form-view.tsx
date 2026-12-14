import {
  ArrowLeftIcon,
  ArrowRightIcon,
  MinusIcon,
  PlusIcon,
} from "lucide-react";
import type {
  ChangeEvent,
  CSSProperties,
  FormEvent,
  MouseEvent,
  ReactNode,
} from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type {
  BookingFormContent,
  FormOption,
  FormQuestion,
  FormSection,
} from "../booking-form";
import {
  allQuestions,
  answerFieldName,
  daysInRange,
  earliestDate,
  FILE_TYPES,
  latestDate,
  MAX_FILE_BYTES,
  MAX_FILES_PER_QUESTION,
  MAX_LONG_ANSWER,
  MAX_NUMBER_ANSWER,
  MAX_SHORT_ANSWER,
  quoteMapOf,
  readBookingFormSubmission,
  shownItems,
} from "../booking-form";
import { quoteBooking } from "../booking-quote";
import { Spinner } from "~/components/ui/spinner";
import { getCurrencyExponent } from "~/features/products/products-format";
import { cn } from "~/lib/utils";

/** What the form borrows from the business's letterhead. */
export type BookingFormBrand = {
  name: string;
  tagline: string;
  logo: string;
  mainColor: string;
  onMain: string;
  textColor: string;
  bodyFont: string;
};

export type BookingFormPrices = Record<
  string,
  { amountMinor: number; currency: string }
>;

export function formatFormPrice(
  price: { amountMinor: number; currency: string },
  locale: string,
) {
  const exponent = getCurrencyExponent(price.currency);
  return new Intl.NumberFormat(locale, {
    currency: price.currency,
    currencyDisplay: "narrowSymbol",
    maximumFractionDigits: exponent,
    minimumFractionDigits: 0,
    style: "currency",
  }).format(price.amountMinor / 10 ** exponent);
}

const fieldClass =
  "w-full rounded-lg border border-[var(--form-line)] bg-white px-3 py-2.5 text-[15px] text-[var(--form-ink)] outline-none transition-shadow placeholder:text-neutral-400 focus:border-[var(--form-brand)] focus:ring-2 focus:ring-[var(--form-brand-soft)]";

function Price({
  productId,
  prices,
  prefix = "",
  suffix = "",
}: {
  productId: string | null;
  prices: BookingFormPrices;
  prefix?: string;
  suffix?: string;
}) {
  const { i18n } = useTranslation();
  const price = productId ? prices[productId] : undefined;
  if (!price) return null;
  return (
    <span className="whitespace-nowrap text-[13px] text-neutral-500 tabular-nums">
      {prefix}
      {formatFormPrice(price, i18n.language)}
      {suffix}
    </span>
  );
}

function NumberField({
  question,
  name,
  id,
}: {
  question: FormQuestion;
  name: string;
  id: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const min = question.min ?? 0;
  const max = question.max ?? MAX_NUMBER_ANSWER;
  const step = (by: number) => {
    const input = ref.current;
    if (!input) return;
    const current =
      input.value === "" ? min - (by > 0 ? 1 : 0) : Number(input.value);
    const next = Math.min(max, Math.max(min, current + by));
    input.value = String(next);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };
  return (
    <div className="flex items-stretch gap-2">
      <button
        aria-label="−1"
        className="grid w-11 place-items-center rounded-lg border border-[var(--form-line)] bg-white text-[var(--form-ink)]"
        onClick={() => step(-1)}
        type="button"
      >
        <MinusIcon aria-hidden="true" className="size-4" />
      </button>
      <input
        className={cn(fieldClass, "w-24 text-center tabular-nums")}
        id={id}
        inputMode="numeric"
        max={max}
        min={min}
        name={name}
        ref={ref}
        required={question.required}
        step={1}
        type="number"
      />
      <button
        aria-label="+1"
        className="grid w-11 place-items-center rounded-lg border border-[var(--form-line)] bg-white text-[var(--form-ink)]"
        onClick={() => step(1)}
        type="button"
      >
        <PlusIcon aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}

type DayCheck = (day: string) => boolean;

/** A date, checked against the days that are full or closed as it's picked. */
function DateField({
  question,
  name,
  id,
  today,
  unavailable,
  describedBy,
}: {
  question: FormQuestion;
  name: string;
  id: string;
  today: string;
  unavailable: DayCheck;
  describedBy?: string;
}) {
  const { t } = useTranslation("bookings", { keyPrefix: "publicForm" });
  return (
    <input
      aria-describedby={describedBy}
      className={fieldClass}
      id={id}
      max={latestDate(question, today) ?? undefined}
      min={earliestDate(question, today)}
      name={name}
      onInput={(event) => {
        const input = event.currentTarget;
        input.setCustomValidity(
          input.value && unavailable(input.value)
            ? t("problems.unavailable")
            : "",
        );
      }}
      required={question.required}
      type="date"
    />
  );
}

/** Start and end dates, sent in that order under the question's name. */
function DateRangeField({
  question,
  name,
  id,
  today,
  unavailable,
  describedBy,
}: {
  question: FormQuestion;
  name: string;
  id: string;
  today: string;
  unavailable: DayCheck;
  describedBy?: string;
}) {
  const { t } = useTranslation("bookings", { keyPrefix: "publicForm" });
  const startRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLInputElement>(null);
  const [start, setStart] = useState("");
  const min = earliestDate(question, today);
  const max = latestDate(question, today) ?? undefined;

  const check = () => {
    const from = startRef.current;
    const to = endRef.current;
    if (!from || !to) return;
    setStart(from.value);
    from.setCustomValidity(
      from.value && unavailable(from.value) ? t("problems.unavailable") : "",
    );
    let problem = "";
    if (from.value && to.value) {
      if (to.value < from.value) {
        problem = t("problems.endBeforeStart");
      } else {
        const days = daysInRange(from.value, to.value);
        const length =
          question.perDay === "nights" ? days.length - 1 : days.length;
        if (
          (question.minLength !== null && length < question.minLength) ||
          (question.maxLength !== null && length > question.maxLength)
        ) {
          problem = t("problems.stayLength");
        } else if (days.some(unavailable)) {
          problem = t("problems.unavailable");
        }
      }
    }
    to.setCustomValidity(problem);
  };

  return (
    <div className="grid grid-cols-2 gap-2" onInput={check}>
      <label className="flex flex-col gap-1 text-[13px] text-neutral-500">
        {t("rangeFrom")}
        <input
          aria-describedby={describedBy}
          className={fieldClass}
          id={id}
          max={max}
          min={min}
          name={name}
          ref={startRef}
          required={question.required}
          type="date"
        />
      </label>
      <label className="flex flex-col gap-1 text-[13px] text-neutral-500">
        {t("rangeTo")}
        <input
          aria-describedby={describedBy}
          className={fieldClass}
          max={max}
          min={start || min}
          name={name}
          ref={endRef}
          required={question.required}
          type="date"
        />
      </label>
    </div>
  );
}

const FILE_ACCEPT = FILE_TYPES.join(",");

/** Photos or PDFs, checked for count, size and type before sending. */
function FileField({
  question,
  name,
  id,
  describedBy,
}: {
  question: FormQuestion;
  name: string;
  id: string;
  describedBy?: string;
}) {
  const { t } = useTranslation("bookings", { keyPrefix: "publicForm" });
  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const files = Array.from(input.files ?? []);
    const types: readonly string[] = FILE_TYPES;
    input.setCustomValidity(
      files.length > MAX_FILES_PER_QUESTION
        ? t("problems.tooManyFiles")
        : files.some((file) => file.size > MAX_FILE_BYTES)
          ? t("problems.fileTooLarge")
          : files.some((file) => !types.includes(file.type))
            ? t("problems.fileType")
            : "",
    );
  };
  return (
    <input
      accept={FILE_ACCEPT}
      aria-describedby={describedBy}
      className={cn(
        fieldClass,
        "file:mr-3 file:rounded-md file:border-0 file:bg-[var(--form-brand-soft)] file:px-3 file:py-1.5 file:font-medium file:text-[14px] file:text-[var(--form-ink)]",
      )}
      id={id}
      multiple={MAX_FILES_PER_QUESTION > 1}
      name={name}
      onChange={onChange}
      required={question.required}
      type="file"
    />
  );
}

function RangeNotes({
  question,
  prices,
}: {
  question: FormQuestion;
  prices: BookingFormPrices;
}) {
  const { t, i18n } = useTranslation("bookings", { keyPrefix: "publicForm" });
  const nights = question.perDay === "nights";
  const stay = (count: number) =>
    t(nights ? "stayNights" : "stayDays", { count });
  const price = question.productId ? prices[question.productId] : undefined;
  const notes = [
    price
      ? t(nights ? "perNightPrice" : "perDayPrice", {
          price: formatFormPrice(price, i18n.language),
        })
      : null,
    question.minLength !== null
      ? t("stayMin", { stay: stay(question.minLength) })
      : null,
    question.maxLength !== null
      ? t("stayMax", { stay: stay(question.maxLength) })
      : null,
  ].filter(Boolean);
  if (notes.length === 0) return null;
  return <p className="text-[13px] text-neutral-500">{notes.join(" ")}</p>;
}

function AdjustNote({ option }: { option: FormOption }) {
  const { t } = useTranslation("bookings", { keyPrefix: "publicForm" });
  if (!option.adjust) return null;
  return (
    <span className="whitespace-nowrap text-[13px] text-neutral-500 tabular-nums">
      {t(
        option.adjust.direction === "discount"
          ? "optionDiscount"
          : "optionSurcharge",
        { percent: option.adjust.percent },
      )}
    </span>
  );
}

function QuestionField({
  question,
  prices,
  today,
  problem,
  unavailable,
}: {
  question: FormQuestion;
  prices: BookingFormPrices;
  today: string;
  problem?: string;
  unavailable: DayCheck;
}) {
  const { t, i18n } = useTranslation("bookings", { keyPrefix: "publicForm" });
  const showPrices = Object.keys(prices).length > 0;
  const id = `field-${question.id}`;
  const name = answerFieldName(question.id);
  const describedBy = [
    question.help ? `${id}-help` : null,
    problem ? `${id}-problem` : null,
  ]
    .filter(Boolean)
    .join(" ");
  const label = question.label.trim() || t("untitled");
  const isGroup =
    question.type === "choice" ||
    question.type === "checkboxes" ||
    question.type === "yesNo";

  const control = (() => {
    switch (question.type) {
      case "shortText":
        return (
          <input
            aria-describedby={describedBy || undefined}
            autoComplete={question.role === "customerName" ? "name" : "off"}
            className={fieldClass}
            id={id}
            maxLength={MAX_SHORT_ANSWER}
            name={name}
            required={question.required}
            type="text"
          />
        );
      case "longText":
      case "address":
        return (
          <textarea
            aria-describedby={describedBy || undefined}
            autoComplete={
              question.type === "address" ? "street-address" : "off"
            }
            className={cn(fieldClass, "min-h-24 resize-y")}
            id={id}
            maxLength={MAX_LONG_ANSWER}
            name={name}
            required={question.required}
            rows={3}
          />
        );
      case "phone":
        return (
          <input
            aria-describedby={describedBy || undefined}
            autoComplete="tel"
            className={fieldClass}
            id={id}
            inputMode="tel"
            name={name}
            required={question.required}
            type="tel"
          />
        );
      case "email":
        return (
          <input
            aria-describedby={describedBy || undefined}
            autoComplete="email"
            className={fieldClass}
            id={id}
            inputMode="email"
            name={name}
            required={question.required}
            type="email"
          />
        );
      case "date":
        return (
          <DateField
            describedBy={describedBy || undefined}
            id={id}
            name={name}
            question={question}
            today={today}
            unavailable={unavailable}
          />
        );
      case "dateRange":
        return (
          <DateRangeField
            describedBy={describedBy || undefined}
            id={id}
            name={name}
            question={question}
            today={today}
            unavailable={unavailable}
          />
        );
      case "file":
        return (
          <FileField
            describedBy={describedBy || undefined}
            id={id}
            name={name}
            question={question}
          />
        );
      case "time":
        return (
          <input
            aria-describedby={describedBy || undefined}
            className={fieldClass}
            id={id}
            name={name}
            required={question.required}
            type="time"
          />
        );
      case "number":
        return <NumberField id={id} name={name} question={question} />;
      case "choice":
      case "checkboxes":
        return (
          <div className="flex flex-col gap-2">
            {question.options.map((option) => (
              <label
                className="flex cursor-pointer items-center gap-3 rounded-lg border border-[var(--form-line)] bg-white px-3 py-3 text-[15px] text-[var(--form-ink)] transition-colors has-[:checked]:border-[var(--form-brand)] has-[:checked]:bg-[var(--form-brand-soft)]"
                key={option.id}
              >
                <input
                  className="size-4 shrink-0 accent-[var(--form-brand)]"
                  name={name}
                  required={question.type === "choice" && question.required}
                  type={question.type === "choice" ? "radio" : "checkbox"}
                  value={option.id}
                />
                <span className="min-w-0 flex-1">
                  {option.label.trim() || t("untitled")}
                </span>
                <Price prices={prices} productId={option.productId} />
                {showPrices ? <AdjustNote option={option} /> : null}
              </label>
            ))}
          </div>
        );
      case "yesNo":
        return (
          <div className="grid grid-cols-2 gap-2">
            {(["yes", "no"] as const).map((value) => (
              <label
                className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-[var(--form-line)] bg-white px-3 py-3 text-[15px] text-[var(--form-ink)] has-[:checked]:border-[var(--form-brand)] has-[:checked]:bg-[var(--form-brand-soft)]"
                key={value}
              >
                <input
                  className="sr-only"
                  name={name}
                  required={question.required}
                  type="radio"
                  value={value}
                />
                {t(value)}
                {value === "yes" ? (
                  <Price
                    prefix="+"
                    prices={prices}
                    productId={question.productId}
                  />
                ) : null}
              </label>
            ))}
          </div>
        );
    }
  })();

  const unitPrice = question.productId ? prices[question.productId] : undefined;
  const help = (
    <>
      {question.help ? (
        <p className="text-[13px] text-neutral-500" id={`${id}-help`}>
          {question.help}
        </p>
      ) : null}
      {question.type === "number" && unitPrice ? (
        <p className="text-[13px] text-neutral-500">
          {t("each", { price: formatFormPrice(unitPrice, i18n.language) })}
        </p>
      ) : null}
      {question.type === "date" && question.weekdays.length > 0 && unitPrice ? (
        <p className="text-[13px] text-neutral-500">
          {t("weekdayPrice", {
            days: new Intl.ListFormat(i18n.language, {
              type: "conjunction",
            }).format(
              question.weekdays.map((day) =>
                new Intl.DateTimeFormat(i18n.language, {
                  timeZone: "UTC",
                  weekday: "long",
                }).format(new Date(Date.UTC(1970, 0, 4 + day))),
              ),
            ),
            price: formatFormPrice(unitPrice, i18n.language),
          })}
        </p>
      ) : null}
      {question.type === "dateRange" ? (
        <RangeNotes prices={showPrices ? prices : {}} question={question} />
      ) : null}
      {question.type === "file" ? (
        <p className="text-[13px] text-neutral-500">
          {t("fileHelp", {
            count: MAX_FILES_PER_QUESTION,
            size: MAX_FILE_BYTES / 1024 / 1024,
          })}
        </p>
      ) : null}
      {question.type === "time" && question.afterTime && unitPrice ? (
        <p className="text-[13px] text-neutral-500">
          {t("afterTime", {
            price: formatFormPrice(unitPrice, i18n.language),
            time: question.afterTime,
          })}
        </p>
      ) : null}
    </>
  );
  const heading = (
    <span className="font-medium text-[15px] text-[var(--form-ink)]">
      {label}
      {question.required ? (
        <span aria-hidden="true" className="text-[var(--form-brand)]">
          {" "}
          *
        </span>
      ) : (
        <span className="font-normal text-neutral-400"> · {t("optional")}</span>
      )}
    </span>
  );

  return (
    <div className="flex flex-col gap-2" data-question={question.id}>
      {isGroup ? (
        <fieldset
          aria-describedby={describedBy || undefined}
          className="flex flex-col gap-2"
        >
          <legend className="mb-2">{heading}</legend>
          {help}
          {control}
        </fieldset>
      ) : (
        <>
          <label htmlFor={id}>{heading}</label>
          {help}
          {control}
        </>
      )}
      {problem ? (
        <p
          className="text-[13px] text-red-600"
          id={`${id}-problem`}
          role="alert"
        >
          {t(
            (question.type === "dateRange" && problem === "outOfRange"
              ? "problems.stayLength"
              : `problems.${problem}`) as "problems.invalid",
          )}
        </p>
      ) : null}
    </div>
  );
}

function sectionIsValid(element: HTMLElement | null) {
  if (!element) return true;
  const fields = element.querySelectorAll<
    HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
  >("input, textarea, select");
  for (const field of fields) {
    if (!field.checkValidity()) {
      field.reportValidity();
      return false;
    }
  }
  return true;
}

/** Reads the answers in a form, by question id, the way the server will. */
function readAnswers(form: HTMLFormElement | null) {
  const values: Record<string, string[]> = {};
  if (!form) return values;
  for (const [key, value] of new FormData(form)) {
    if (!key.startsWith("q.")) continue;
    const questionId = key.slice(2);
    const text =
      typeof value === "string"
        ? value
        : value.name
          ? `file:${value.name}`
          : "";
    values[questionId] = [...(values[questionId] ?? []), text];
  }
  return values;
}

/**
 * What the answers so far add up to, at the prices shown: the priced lines,
 * then any discount or surcharge. Null until something is priced.
 */
function estimateTotal(
  content: BookingFormContent,
  values: Record<string, string[]>,
  prices: BookingFormPrices,
  today: string,
) {
  const { answers } = readBookingFormSubmission(
    content,
    (questionId) => values[questionId] ?? [],
    today,
  );
  const timeQuestion = allQuestions(content).find(
    (question) => question.role === "eventTime",
  );
  const quote = quoteBooking({
    answers,
    eventTime:
      answers.find((answer) => answer.itemId === timeQuestion?.id)?.answer ??
      "",
    map: { ...quoteMapOf(content), cautionMinor: null },
  });
  let subtotal = 0;
  let currency: string | null = null;
  for (const line of quote.lines) {
    const price = prices[line.productId];
    if (!price) continue;
    subtotal += price.amountMinor * line.quantity;
    currency = price.currency;
  }
  if (!currency) return null;
  let total = subtotal;
  for (const adjustment of quote.adjustments) {
    const amount = Math.round((subtotal * adjustment.percent) / 100);
    total += adjustment.direction === "discount" ? -amount : amount;
  }
  return { amountMinor: Math.max(0, total), currency };
}

/**
 * A booking form as customers see it, one section at a time, in the
 * business's colours. The public page wraps it in a real form; the builder
 * shows it as a live preview with `preview`.
 */
export function BookingFormView({
  title,
  content,
  brand,
  prices,
  today,
  problems = {},
  submitting = false,
  preview = false,
  focusQuestionId,
  storageKey,
  onSubmit,
  hiddenFields,
  unavailableDays,
  onStart,
}: {
  title: string;
  content: BookingFormContent;
  brand: BookingFormBrand;
  prices: BookingFormPrices;
  today: string;
  problems?: Record<string, string>;
  submitting?: boolean;
  preview?: boolean;
  /** In the builder, the question being edited: its section is shown. */
  focusQuestionId?: string | null;
  /** Unfinished answers are kept in the browser under this key. */
  storageKey?: string;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  hiddenFields?: ReactNode;
  /** Days that are full or closed, which date questions refuse. */
  unavailableDays?: readonly string[];
  /** Called once, when the customer first answers something. */
  onStart?: () => void;
}) {
  const { t, i18n } = useTranslation("bookings", { keyPrefix: "publicForm" });
  const sections: FormSection[] = content.sections.filter(
    (section) =>
      section.questions.length > 0 || section.title || section.description,
  );
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<Record<string, string[]>>({});
  const formRef = useRef<HTMLFormElement>(null);
  const refresh = useCallback(
    () => setValues(readAnswers(formRef.current)),
    [],
  );
  const started = useRef(false);
  const markStarted = () => {
    if (started.current || preview) return;
    started.current = true;
    onStart?.();
  };

  const shown = shownItems(content, (questionId) => values[questionId] ?? []);
  const visible = sections.flatMap((section, index) =>
    shown.sections.has(section.id) ? [index] : [],
  );
  const current = visible.includes(step)
    ? step
    : (visible.find((index) => index > step) ?? visible.at(-1) ?? 0);
  const position = Math.max(0, visible.indexOf(current));
  const last = visible.at(-1) ?? 0;

  const unavailableSet = useMemo(
    () => new Set(unavailableDays ?? []),
    [unavailableDays],
  );
  const unavailable = useCallback(
    (day: string) => unavailableSet.has(day),
    [unavailableSet],
  );
  const display = content.settings.priceDisplay;
  const shownPrices = display === "none" ? {} : prices;

  // In the builder, follow the question being edited.
  useEffect(() => {
    if (!focusQuestionId) return;
    const index = sections.findIndex((section) =>
      section.questions.some((question) => question.id === focusQuestionId),
    );
    if (index >= 0) setStep(index);
  }, [focusQuestionId, sections]);

  // Jump to the first section the server found a problem in.
  useEffect(() => {
    const first = Object.keys(problems)[0];
    if (!first) return;
    const index = sections.findIndex((section) =>
      section.questions.some((question) => question.id === first),
    );
    if (index >= 0) setStep(index);
  }, [problems, sections]);

  // Put back unfinished answers from this browser.
  useEffect(() => {
    if (!storageKey || !formRef.current) return;
    let saved: Record<string, string[]> | null = null;
    try {
      saved = JSON.parse(window.localStorage.getItem(storageKey) ?? "null");
    } catch {
      saved = null;
    }
    if (!saved) return;
    // Fields that share a name (a date range's two ends) take turns.
    const used: Record<string, number> = {};
    for (const element of Array.from(formRef.current.elements)) {
      const field = element as HTMLInputElement;
      const stored = field.name ? saved[field.name] : undefined;
      if (!stored || field.type === "file" || field.type === "hidden") {
        continue;
      }
      if (field.type === "radio" || field.type === "checkbox") {
        field.checked = stored.includes(field.value);
      } else {
        const at = used[field.name] ?? 0;
        field.value = stored[at] ?? "";
        used[field.name] = at + 1;
      }
    }
    refresh();
  }, [storageKey, refresh]);

  const remember = () => {
    if (!storageKey || !formRef.current) return;
    const values: Record<string, string[]> = {};
    for (const element of Array.from(formRef.current.elements)) {
      const field = element as HTMLInputElement;
      if (!field.name.startsWith("q.") || field.type === "file") continue;
      if (
        (field.type === "radio" || field.type === "checkbox") &&
        !field.checked
      ) {
        continue;
      }
      values[field.name] = [...(values[field.name] ?? []), field.value];
    }
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(values));
    } catch {
      // Private windows can refuse storage; the form still works.
    }
  };

  const sectionElement = (index: number) =>
    formRef.current?.querySelector<HTMLElement>(
      `[data-section-index="${index}"]`,
    ) ?? null;

  const next = (event: MouseEvent<HTMLButtonElement>) => {
    // The Send button takes this one's place: don't let this tap submit.
    event.preventDefault();
    if (preview || sectionIsValid(sectionElement(current))) {
      setStep(visible[position + 1] ?? last);
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const hasPrices = Object.keys(shownPrices).length > 0;
  const estimate =
    display === "estimate"
      ? estimateTotal(content, values, prices, today)
      : null;
  const caution = content.settings.cautionMinor;
  const style = {
    "--form-brand": brand.mainColor,
    "--form-brand-soft": `color-mix(in srgb, ${brand.mainColor} 12%, white)`,
    "--form-ink": brand.textColor,
    "--form-line": "#e3e3e6",
    "--form-on-brand": brand.onMain,
    fontFamily: `"${brand.bodyFont}", system-ui, -apple-system, "Segoe UI", sans-serif`,
  } as CSSProperties;

  return (
    <div
      className="overflow-hidden rounded-2xl bg-white text-[var(--form-ink)] shadow-sm"
      style={style}
    >
      <header className="flex items-center gap-3 bg-[var(--form-brand)] px-5 py-4 text-[var(--form-on-brand)]">
        {brand.logo ? (
          <img
            alt=""
            className="size-11 shrink-0 object-contain"
            src={brand.logo}
          />
        ) : null}
        <div className="min-w-0">
          <p className="truncate font-semibold text-[17px] leading-tight">
            {brand.name}
          </p>
          {brand.tagline ? (
            <p className="truncate text-[12px] opacity-85">{brand.tagline}</p>
          ) : null}
        </div>
      </header>
      <form
        className="flex flex-col gap-6 px-5 pt-5 pb-6"
        encType="multipart/form-data"
        method="post"
        noValidate
        onChange={() => {
          markStarted();
          remember();
          refresh();
        }}
        onInput={() => {
          markStarted();
          remember();
          refresh();
        }}
        onSubmit={(event) => {
          if (preview) {
            event.preventDefault();
            return;
          }
          for (const index of visible) {
            const fields =
              sectionElement(index)?.querySelectorAll<HTMLInputElement>(
                "input, textarea, select",
              ) ?? [];
            if (Array.from(fields).some((field) => !field.checkValidity())) {
              event.preventDefault();
              setStep(index);
              requestAnimationFrame(() =>
                sectionIsValid(sectionElement(index)),
              );
              return;
            }
          }
          onSubmit?.(event);
        }}
        ref={formRef}
      >
        <div className="flex flex-col gap-1">
          <h1 className="font-semibold text-[21px] leading-snug">{title}</h1>
          {content.intro && current === 0 ? (
            <p className="whitespace-pre-line text-[14px] text-neutral-600">
              {content.intro}
            </p>
          ) : null}
        </div>
        {visible.length > 1 ? (
          <div className="flex flex-col gap-1.5">
            <div
              aria-hidden="true"
              className="h-1 overflow-hidden rounded-full bg-[var(--form-brand-soft)]"
            >
              <div
                className="h-full rounded-full bg-[var(--form-brand)] transition-[width]"
                style={{
                  width: `${((position + 1) / visible.length) * 100}%`,
                }}
              />
            </div>
            <p className="text-[12px] text-neutral-500">
              {t("step", { count: visible.length, current: position + 1 })}
            </p>
          </div>
        ) : null}
        {hiddenFields}
        {sections.map((section, index) => (
          <section
            aria-label={section.title || undefined}
            className="flex flex-col gap-5"
            data-section-index={index}
            hidden={index !== current}
            key={section.id}
          >
            <fieldset
              className="contents"
              disabled={!shown.sections.has(section.id)}
            >
              {section.title || section.description ? (
                <div className="flex flex-col gap-1">
                  {section.title ? (
                    <h2 className="font-semibold text-[16px]">
                      {section.title}
                    </h2>
                  ) : null}
                  {section.description ? (
                    <p className="whitespace-pre-line text-[14px] text-neutral-600">
                      {section.description}
                    </p>
                  ) : null}
                </div>
              ) : null}
              {section.questions.map((question) => {
                const on = shown.questions.has(question.id);
                // Hidden questions are disabled: not checked and not sent.
                return (
                  <fieldset
                    className={on ? "contents" : "hidden"}
                    disabled={!on}
                    key={question.id}
                  >
                    <QuestionField
                      prices={shownPrices}
                      problem={problems[question.id]}
                      question={question}
                      today={today}
                      unavailable={unavailable}
                    />
                  </fieldset>
                );
              })}
            </fieldset>
          </section>
        ))}
        {estimate ? (
          <div
            aria-live="polite"
            className="flex items-baseline justify-between gap-3 rounded-lg border border-[var(--form-line)] px-3 py-2.5"
          >
            <span className="flex flex-col">
              <span className="font-medium text-[14px]">
                {t("estimateTitle")}
              </span>
              <span className="text-[12px] text-neutral-500">
                {t("estimateNote")}
              </span>
            </span>
            <span className="font-semibold text-[17px] tabular-nums">
              {formatFormPrice(estimate, i18n.language)}
            </span>
          </div>
        ) : null}
        {current === last && (hasPrices || caution) ? (
          <div className="flex flex-col gap-1 rounded-lg bg-neutral-50 px-3 py-2.5 text-[13px] text-neutral-600">
            {caution ? (
              <p>
                {t("caution", {
                  price: formatFormPrice(
                    {
                      amountMinor: caution,
                      currency: Object.values(prices)[0]?.currency ?? "NGN",
                    },
                    i18n.language,
                  ),
                })}
              </p>
            ) : null}
            {hasPrices ? <p>{t("pricesNote")}</p> : null}
          </div>
        ) : null}
        <div className="flex items-center gap-3">
          {position > 0 ? (
            <button
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-3 font-medium text-[15px] text-neutral-600 hover:bg-neutral-100"
              onClick={() => setStep(visible[position - 1] ?? 0)}
              type="button"
            >
              <ArrowLeftIcon aria-hidden="true" className="size-4" />
              {t("back")}
            </button>
          ) : null}
          {current < last ? (
            <button
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-[var(--form-brand)] px-5 py-3 font-semibold text-[15px] text-[var(--form-on-brand)]"
              key="next"
              onClick={next}
              type="button"
            >
              {t("next")}
              <ArrowRightIcon aria-hidden="true" className="size-4" />
            </button>
          ) : (
            <button
              className="ml-auto inline-flex items-center gap-2 rounded-lg bg-[var(--form-brand)] px-5 py-3 font-semibold text-[15px] text-[var(--form-on-brand)] disabled:opacity-70"
              disabled={submitting || preview}
              key="submit"
              type="submit"
            >
              {submitting ? <Spinner /> : null}
              {submitting ? t("sending") : t("submit")}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

/** The thank-you message after a submission. */
export function BookingFormThanks({
  brand,
  title,
  message,
  dealUrl,
}: {
  brand: BookingFormBrand;
  title: string;
  message: string;
  /** Where the customer sees what was sent to them and pays. */
  dealUrl?: string | null;
}) {
  const { t } = useTranslation("bookings", { keyPrefix: "publicForm" });
  const style = {
    "--form-brand": brand.mainColor,
    "--form-on-brand": brand.onMain,
    fontFamily: `"${brand.bodyFont}", system-ui, -apple-system, "Segoe UI", sans-serif`,
  } as CSSProperties;
  return (
    <div
      className="overflow-hidden rounded-2xl bg-white text-neutral-800 shadow-sm"
      style={style}
    >
      <header className="flex items-center gap-3 bg-[var(--form-brand)] px-5 py-4 text-[var(--form-on-brand)]">
        {brand.logo ? (
          <img
            alt=""
            className="size-11 shrink-0 object-contain"
            src={brand.logo}
          />
        ) : null}
        <p className="truncate font-semibold text-[17px]">{brand.name}</p>
      </header>
      <div className="flex flex-col gap-2 px-5 py-8 text-center">
        <h1 className="font-semibold text-[21px]">{t("thanksTitle")}</h1>
        <p className="text-[14px] text-neutral-500">{title}</p>
        <p className="whitespace-pre-line text-[15px] text-neutral-700">
          {message || t("thanksDefault")}
        </p>
        {dealUrl ? (
          <div className="flex flex-col items-center gap-2 pt-4">
            <a
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--form-brand)] px-5 py-3 font-semibold text-[15px] text-[var(--form-on-brand)]"
              href={dealUrl}
            >
              {t("openDeal")}
              <ArrowRightIcon aria-hidden="true" className="size-4" />
            </a>
            <p className="text-[13px] text-neutral-500">{t("openDealHint")}</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
