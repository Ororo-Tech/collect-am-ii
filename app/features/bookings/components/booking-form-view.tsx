import {
  ArrowLeftIcon,
  ArrowRightIcon,
  MinusIcon,
  PlusIcon,
} from "lucide-react";
import type { CSSProperties, FormEvent, MouseEvent, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type {
  BookingFormContent,
  FormQuestion,
  FormSection,
} from "../booking-form";
import {
  answerFieldName,
  earliestDate,
  MAX_LONG_ANSWER,
  MAX_NUMBER_ANSWER,
  MAX_SHORT_ANSWER,
} from "../booking-form";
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

function QuestionField({
  question,
  prices,
  today,
  problem,
}: {
  question: FormQuestion;
  prices: BookingFormPrices;
  today: string;
  problem?: string;
}) {
  const { t, i18n } = useTranslation("bookings", { keyPrefix: "publicForm" });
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
          <input
            aria-describedby={describedBy || undefined}
            className={fieldClass}
            id={id}
            min={earliestDate(question, today)}
            name={name}
            required={question.required}
            type="date"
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
          {t(`problems.${problem}` as "problems.invalid")}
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
}) {
  const { t, i18n } = useTranslation("bookings", { keyPrefix: "publicForm" });
  const sections: FormSection[] = content.sections.filter(
    (section) =>
      section.questions.length > 0 || section.title || section.description,
  );
  const [step, setStep] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const last = Math.max(0, sections.length - 1);
  const current = Math.min(step, last);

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
    for (const element of Array.from(formRef.current.elements)) {
      const field = element as HTMLInputElement;
      const values = field.name ? saved[field.name] : undefined;
      if (!values) continue;
      if (field.type === "radio" || field.type === "checkbox") {
        field.checked = values.includes(field.value);
      } else if (field.type !== "hidden") {
        field.value = values[0] ?? "";
      }
    }
  }, [storageKey]);

  const remember = () => {
    if (!storageKey || !formRef.current) return;
    const values: Record<string, string[]> = {};
    for (const [key, value] of new FormData(formRef.current)) {
      if (!key.startsWith("q.") || typeof value !== "string") continue;
      values[key] = [...(values[key] ?? []), value];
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
      setStep(Math.min(last, current + 1));
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const hasPrices = Object.keys(prices).length > 0;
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
            className="size-11 shrink-0 rounded-md bg-white object-contain p-1"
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
        method="post"
        noValidate
        onChange={remember}
        onInput={remember}
        onSubmit={(event) => {
          if (preview) {
            event.preventDefault();
            return;
          }
          for (let index = 0; index <= last; index += 1) {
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
        {sections.length > 1 ? (
          <div className="flex flex-col gap-1.5">
            <div
              aria-hidden="true"
              className="h-1 overflow-hidden rounded-full bg-[var(--form-brand-soft)]"
            >
              <div
                className="h-full rounded-full bg-[var(--form-brand)] transition-[width]"
                style={{ width: `${((current + 1) / sections.length) * 100}%` }}
              />
            </div>
            <p className="text-[12px] text-neutral-500">
              {t("step", { count: sections.length, current: current + 1 })}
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
            {section.title || section.description ? (
              <div className="flex flex-col gap-1">
                {section.title ? (
                  <h2 className="font-semibold text-[16px]">{section.title}</h2>
                ) : null}
                {section.description ? (
                  <p className="whitespace-pre-line text-[14px] text-neutral-600">
                    {section.description}
                  </p>
                ) : null}
              </div>
            ) : null}
            {section.questions.map((question) => (
              <QuestionField
                key={question.id}
                prices={prices}
                problem={problems[question.id]}
                question={question}
                today={today}
              />
            ))}
          </section>
        ))}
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
          {current > 0 ? (
            <button
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-3 font-medium text-[15px] text-neutral-600 hover:bg-neutral-100"
              onClick={() => setStep(current - 1)}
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
}: {
  brand: BookingFormBrand;
  title: string;
  message: string;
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
            className="size-11 shrink-0 rounded-md bg-white object-contain p-1"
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
      </div>
    </div>
  );
}
