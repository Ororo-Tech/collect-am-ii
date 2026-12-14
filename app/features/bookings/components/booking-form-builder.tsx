import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
  ExternalLinkIcon,
  MessageCircleIcon,
  PackageIcon,
  PlusIcon,
  QrCodeIcon,
  SettingsIcon,
  Trash2Icon,
  TriangleAlertIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useFetcher } from "react-router";

import type { BookingField } from "../booking-fields";
import { BOOKING_FIELDS } from "../booking-fields";
import type {
  BookingFormContent,
  FormCondition,
  FormOption,
  FormQuestion,
  FormSection,
  PublishProblem,
  QuestionType,
} from "../booking-form";
import {
  allQuestions,
  CHOICE_TYPES,
  CONDITION_TYPES,
  conditionOptions,
  FORM_OUTCOMES,
  MAX_FILE_BYTES,
  MAX_FILES_PER_QUESTION,
  MAX_OPTIONS,
  newOption,
  newQuestion,
  newSection,
  PRICE_DISPLAYS,
  publishProblems,
  QUESTION_TYPES,
  questionsBefore,
  ROLE_TYPES,
} from "../booking-form";
import type { BuilderAvailability } from "./booking-form-availability";
import { BookingFormAvailability } from "./booking-form-availability";
import type { BookingFormBrand } from "./booking-form-view";
import { BookingFormView, formatFormPrice } from "./booking-form-view";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { Input, inputClassName } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Spinner } from "~/components/ui/spinner";
import { Switch } from "~/components/ui/switch";
import { Textarea } from "~/components/ui/textarea";
import {
  majorToMinorUnits,
  minorUnitsToMajorString,
} from "~/features/products/products-format";
import { DEFAULT_CURRENCY } from "~/features/templates/shared/common-currencies";
import { cn } from "~/lib/utils";

export const SAVE_FORM_DRAFT_INTENT = "saveFormDraft";
export const PUBLISH_FORM_INTENT = "publishForm";
export const DISCARD_FORM_DRAFT_INTENT = "discardFormDraft";
export const CHANGE_FORM_SLUG_INTENT = "changeFormSlug";

export type BuilderProduct = {
  id: string;
  name: string;
  unitPriceMinor: number;
  currency: string;
};

type ActionData =
  | { ok: true; intent: string; version?: number }
  | { ok: false; intent: string; problems?: PublishProblem[]; error?: string };

// Selects count as read-only in CSS; don't fade them like read-only inputs.
const selectClass = cn(inputClassName, "h-9 read-only:opacity-100");

function ProductSelect({
  id,
  value,
  products,
  onChange,
  emptyLabel,
}: {
  id: string;
  value: string | null;
  products: BuilderProduct[];
  onChange: (productId: string | null) => void;
  emptyLabel: string;
}) {
  const { i18n } = useTranslation();
  const missing = value && !products.some((product) => product.id === value);
  return (
    <select
      className={cn(selectClass, missing && "border-destructive")}
      id={id}
      onChange={(event) => onChange(event.target.value || null)}
      value={value ?? ""}
    >
      <option value="">{emptyLabel}</option>
      {missing ? <option value={value}>⚠ {value}</option> : null}
      {products.map((product) => (
        <option key={product.id} value={product.id}>
          {product.name} ·{" "}
          {formatFormPrice(
            { amountMinor: product.unitPriceMinor, currency: product.currency },
            i18n.language,
          )}
        </option>
      ))}
    </select>
  );
}

function OptionsEditor({
  question,
  products,
  onChange,
}: {
  question: FormQuestion;
  products: BuilderProduct[];
  onChange: (options: FormOption[]) => void;
}) {
  const { t, i18n } = useTranslation("bookings", { keyPrefix: "builder" });
  const update = (index: number, patch: Partial<FormOption>) =>
    onChange(
      question.options.map((option, at) =>
        at === index ? { ...option, ...patch } : option,
      ),
    );
  const nameOf = (productId: string | null) =>
    products.find((product) => product.id === productId)?.name ?? null;
  // Linking a product names the option after it, unless it already has a
  // name of its own.
  const linkProduct = (
    option: FormOption,
    productId: string | null,
  ): Partial<FormOption> => {
    const label = option.label.trim();
    const named = productId ? nameOf(productId) : null;
    return named && (!label || label === nameOf(option.productId))
      ? { label: named, productId }
      : { productId };
  };
  const unused = products.filter(
    (product) =>
      !question.options.some((option) => option.productId === product.id),
  );
  const move = (index: number, by: number) => {
    const next = [...question.options];
    const [moved] = next.splice(index, 1);
    if (!moved) return;
    next.splice(index + by, 0, moved);
    onChange(next);
  };
  return (
    <div className="flex flex-col gap-2">
      <p className="font-medium text-sm">{t("options")}</p>
      {question.options.map((option, index) => (
        <div
          className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-md border p-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
          key={option.id}
        >
          <Input
            aria-label={t("optionLabel", { number: index + 1 })}
            onChange={(event) => update(index, { label: event.target.value })}
            placeholder={t("optionPlaceholder", { number: index + 1 })}
            value={option.label}
          />
          <div className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto">
            <ProductSelect
              emptyLabel={t("noPrice")}
              id={`option-product-${option.id}`}
              onChange={(productId) =>
                update(index, linkProduct(option, productId))
              }
              products={products}
              value={option.productId}
            />
          </div>
          <div className="col-span-2 row-start-3 flex items-center gap-2 sm:col-span-2 sm:row-start-2">
            <select
              aria-label={t("adjustLabel", { number: index + 1 })}
              className={cn(selectClass, "w-auto")}
              onChange={(event) => {
                const direction = event.target.value;
                update(index, {
                  adjust:
                    direction === "discount" || direction === "surcharge"
                      ? { direction, percent: option.adjust?.percent ?? 10 }
                      : null,
                });
              }}
              value={option.adjust?.direction ?? ""}
            >
              <option value="">{t("adjustNone")}</option>
              <option value="discount">{t("adjustDiscount")}</option>
              <option value="surcharge">{t("adjustSurcharge")}</option>
            </select>
            {option.adjust ? (
              <span className="flex items-center gap-1 text-sm">
                <Input
                  aria-label={t("adjustPercent", { number: index + 1 })}
                  className="w-20"
                  inputMode="decimal"
                  max={100}
                  min={1}
                  onChange={(event) =>
                    update(index, {
                      adjust: option.adjust
                        ? {
                            ...option.adjust,
                            percent: Number(event.target.value) || 0,
                          }
                        : null,
                    })
                  }
                  type="number"
                  value={option.adjust.percent || ""}
                />
                %
              </span>
            ) : null}
          </div>
          <div className="col-start-2 row-start-1 flex items-center gap-0.5 sm:col-start-3">
            <Button
              aria-label={t("moveOptionUp")}
              disabled={index === 0}
              onClick={() => move(index, -1)}
              size="icon-sm"
              type="button"
              variant="ghost"
            >
              <ArrowUpIcon aria-hidden="true" />
            </Button>
            <Button
              aria-label={t("moveOptionDown")}
              disabled={index === question.options.length - 1}
              onClick={() => move(index, 1)}
              size="icon-sm"
              type="button"
              variant="ghost"
            >
              <ArrowDownIcon aria-hidden="true" />
            </Button>
            <Button
              aria-label={t("removeOption", { number: index + 1 })}
              onClick={() =>
                onChange(question.options.filter((_, at) => at !== index))
              }
              size="icon-sm"
              type="button"
              variant="ghost"
            >
              <Trash2Icon aria-hidden="true" />
            </Button>
          </div>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          disabled={question.options.length >= MAX_OPTIONS}
          onClick={() => onChange([...question.options, newOption()])}
          size="sm"
          type="button"
          variant="outline"
        >
          <PlusIcon aria-hidden="true" />
          {t("addOption")}
        </Button>
        {unused.length > 0 ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                disabled={question.options.length >= MAX_OPTIONS}
                size="sm"
                type="button"
                variant="ghost"
              >
                <PackageIcon aria-hidden="true" />
                {t("addFromProducts")}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              className="max-h-72 overflow-y-auto"
            >
              {unused.map((product) => (
                <DropdownMenuItem
                  key={product.id}
                  onSelect={() =>
                    onChange([
                      // An empty option left over is replaced by the product.
                      ...question.options.filter(
                        (option) => option.label.trim() || option.productId,
                      ),
                      { ...newOption(product.name), productId: product.id },
                    ])
                  }
                >
                  <span className="min-w-0 flex-1 truncate">
                    {product.name}
                  </span>
                  <span className="text-muted-foreground text-xs tabular-nums">
                    {formatFormPrice(
                      {
                        amountMinor: product.unitPriceMinor,
                        currency: product.currency,
                      },
                      i18n.language,
                    )}
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>
      <p className="text-muted-foreground text-xs">{t("optionsHint")}</p>
    </div>
  );
}

/**
 * "Show this only when…": a question earlier in the form, and which of its
 * answers show this one. No answers ticked means any answer.
 */
function ConditionEditor({
  id,
  label,
  condition,
  earlier,
  onChange,
}: {
  id: string;
  label: string;
  condition: FormCondition | null;
  earlier: readonly FormQuestion[];
  onChange: (condition: FormCondition | null) => void;
}) {
  const { t } = useTranslation("bookings", { keyPrefix: "builder" });
  const target = earlier.find(
    (question) => question.id === condition?.questionId,
  );
  const missing = condition !== null && !target;
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <select
        className={cn(selectClass, missing && "border-destructive")}
        id={id}
        onChange={(event) =>
          onChange(
            event.target.value
              ? { optionIds: [], questionId: event.target.value }
              : null,
          )
        }
        value={condition?.questionId ?? ""}
      >
        <option value="">{t("always")}</option>
        {missing ? (
          <option value={condition.questionId}>
            ⚠ {t("conditionMissing")}
          </option>
        ) : null}
        {earlier.map((question) => (
          <option key={question.id} value={question.id}>
            {t("whenAnswered", {
              question: question.label.trim() || t("untitledQuestion"),
            })}
          </option>
        ))}
      </select>
      {condition && target && CONDITION_TYPES.has(target.type) ? (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="pb-1 text-muted-foreground text-xs">
            {t("showIfOptions")}
          </legend>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5">
            {conditionOptions(target).map((option, index) => (
              <label
                className="flex items-center gap-2 text-sm"
                key={option.id}
              >
                <input
                  checked={condition.optionIds.includes(option.id)}
                  className="size-4 accent-primary"
                  onChange={(event) =>
                    onChange({
                      ...condition,
                      optionIds: event.target.checked
                        ? [...condition.optionIds, option.id]
                        : condition.optionIds.filter(
                            (optionId) => optionId !== option.id,
                          ),
                    })
                  }
                  type="checkbox"
                />
                {target.type === "yesNo"
                  ? t(option.id === "yes" ? "yes" : "no")
                  : option.label.trim() ||
                    t("optionPlaceholder", { number: index + 1 })}
              </label>
            ))}
          </div>
          <p className="text-muted-foreground text-xs">{t("showIfHint")}</p>
        </fieldset>
      ) : null}
    </div>
  );
}

function WeekdayPicker({
  id,
  value,
  onChange,
}: {
  id: string;
  value: readonly number[];
  onChange: (weekdays: number[]) => void;
}) {
  const { t, i18n } = useTranslation("bookings", { keyPrefix: "builder" });
  const names = useMemo(() => {
    const format = new Intl.DateTimeFormat(i18n.language, {
      timeZone: "UTC",
      weekday: "short",
    });
    // 4 January 1970 was a Sunday: day 0, the way dates count weekdays.
    return Array.from({ length: 7 }, (_, day) =>
      format.format(new Date(Date.UTC(1970, 0, 4 + day))),
    );
  }, [i18n.language]);
  return (
    <fieldset className="flex flex-col gap-1.5" id={id}>
      <legend className="pb-1.5 font-medium text-sm">{t("weekdays")}</legend>
      <div className="flex flex-wrap gap-1">
        {names.map((name, day) => {
          const on = value.includes(day);
          return (
            <button
              aria-pressed={on}
              className={cn(
                "h-8 min-w-11 rounded-md border px-2 text-sm",
                on
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-background hover:bg-muted",
              )}
              key={name}
              onClick={() =>
                onChange(
                  on
                    ? value.filter((entry) => entry !== day)
                    : [...value, day].sort(),
                )
              }
              type="button"
            >
              {name}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

const countValue = (value: string) => (value === "" ? null : Number(value));

function CountField({
  id,
  label,
  hint,
  value,
  min = 0,
  max,
  onChange,
}: {
  id: string;
  label: string;
  hint?: string;
  value: number | null;
  min?: number;
  max?: number;
  onChange: (value: number | null) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        inputMode="numeric"
        max={max}
        min={min}
        onChange={(event) => onChange(countValue(event.target.value))}
        type="number"
        value={value ?? ""}
      />
      {hint ? <p className="text-muted-foreground text-xs">{hint}</p> : null}
    </div>
  );
}

function QuestionEditor({
  question,
  products,
  takenRoles,
  earlier,
  onChange,
}: {
  question: FormQuestion;
  products: BuilderProduct[];
  takenRoles: ReadonlySet<BookingField>;
  earlier: readonly FormQuestion[];
  onChange: (patch: Partial<FormQuestion>) => void;
}) {
  const { t } = useTranslation("bookings", { keyPrefix: "builder" });
  const roles = BOOKING_FIELDS.filter(
    (role) =>
      ROLE_TYPES[role].includes(question.type) &&
      (role === question.role || !takenRoles.has(role)),
  );
  const id = (part: string) => `q-${question.id}-${part}`;
  return (
    <div className="flex flex-col gap-4 border-t pt-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id("label")}>{t("question")}</Label>
        <Input
          id={id("label")}
          onChange={(event) => onChange({ label: event.target.value })}
          placeholder={t("questionPlaceholder")}
          value={question.label}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id("help")}>{t("help")}</Label>
        <Input
          id={id("help")}
          onChange={(event) => onChange({ help: event.target.value })}
          placeholder={t("helpPlaceholder")}
          value={question.help}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={id("role")}>{t("role")}</Label>
          <select
            className={selectClass}
            id={id("role")}
            onChange={(event) =>
              onChange({
                afterTime:
                  event.target.value === "eventTime"
                    ? question.afterTime
                    : null,
                role: (event.target.value || null) as BookingField | null,
              })
            }
            value={question.role ?? ""}
          >
            <option value="">{t("noRole")}</option>
            {roles.map((role) => (
              <option key={role} value={role}>
                {t(`roles.${role}`)}
              </option>
            ))}
          </select>
          <p className="text-muted-foreground text-xs">{t("roleHint")}</p>
        </div>
        <div className="flex items-center gap-3 sm:pt-6">
          <Switch
            checked={question.required}
            id={id("required")}
            onCheckedChange={(required) => onChange({ required })}
          />
          <Label htmlFor={id("required")}>{t("required")}</Label>
        </div>
      </div>

      {CHOICE_TYPES.has(question.type) ? (
        <OptionsEditor
          onChange={(options) => onChange({ options })}
          products={products}
          question={question}
        />
      ) : null}

      {question.type === "number" ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={id("min")}>{t("min")}</Label>
            <Input
              id={id("min")}
              inputMode="numeric"
              min={0}
              onChange={(event) =>
                onChange({
                  min:
                    event.target.value === ""
                      ? null
                      : Number(event.target.value),
                })
              }
              type="number"
              value={question.min ?? ""}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={id("max")}>{t("max")}</Label>
            <Input
              id={id("max")}
              inputMode="numeric"
              min={0}
              onChange={(event) =>
                onChange({
                  max:
                    event.target.value === ""
                      ? null
                      : Number(event.target.value),
                })
              }
              type="number"
              value={question.max ?? ""}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={id("product")}>{t("eachAdds")}</Label>
            <ProductSelect
              emptyLabel={t("noPrice")}
              id={id("product")}
              onChange={(productId) => onChange({ productId })}
              products={products}
              value={question.productId}
            />
          </div>
        </div>
      ) : null}

      {question.type === "yesNo" ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={id("product")}>{t("yesAdds")}</Label>
          <ProductSelect
            emptyLabel={t("noPrice")}
            id={id("product")}
            onChange={(productId) => onChange({ productId })}
            products={products}
            value={question.productId}
          />
        </div>
      ) : null}

      {question.type === "date" || question.type === "dateRange" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <CountField
            hint={t("minDaysAheadHint")}
            id={id("ahead")}
            label={t("minDaysAhead")}
            max={365}
            onChange={(minDaysAhead) => onChange({ minDaysAhead })}
            value={question.minDaysAhead}
          />
          <CountField
            hint={t("maxDaysAheadHint")}
            id={id("latest")}
            label={t("maxDaysAhead")}
            max={730}
            onChange={(maxDaysAhead) => onChange({ maxDaysAhead })}
            value={question.maxDaysAhead}
          />
        </div>
      ) : null}

      {question.type === "date" ? (
        <div className="flex flex-col gap-3">
          <WeekdayPicker
            id={id("weekdays")}
            onChange={(weekdays) => onChange({ weekdays })}
            value={question.weekdays}
          />
          <div className="flex flex-col gap-1.5 sm:max-w-sm">
            <Label htmlFor={id("product")}>{t("weekdayAdds")}</Label>
            <ProductSelect
              emptyLabel={t("noPrice")}
              id={id("product")}
              onChange={(productId) => onChange({ productId })}
              products={products}
              value={question.productId}
            />
            <p className="text-muted-foreground text-xs">{t("weekdaysHint")}</p>
          </div>
        </div>
      ) : null}

      {question.type === "dateRange" ? (
        <div className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={id("per")}>{t("perDay")}</Label>
              <select
                className={selectClass}
                id={id("per")}
                onChange={(event) =>
                  onChange({
                    perDay: event.target.value === "nights" ? "nights" : "days",
                  })
                }
                value={question.perDay}
              >
                <option value="days">{t("perDayDays")}</option>
                <option value="nights">{t("perDayNights")}</option>
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={id("product")}>
                {t(
                  question.perDay === "nights"
                    ? "eachNightAdds"
                    : "eachDayAdds",
                )}
              </Label>
              <ProductSelect
                emptyLabel={t("noPrice")}
                id={id("product")}
                onChange={(productId) => onChange({ productId })}
                products={products}
                value={question.productId}
              />
            </div>
            <CountField
              id={id("shortest")}
              label={t("minLength")}
              max={365}
              min={1}
              onChange={(minLength) => onChange({ minLength })}
              value={question.minLength}
            />
            <CountField
              id={id("longest")}
              label={t("maxLength")}
              max={365}
              min={1}
              onChange={(maxLength) => onChange({ maxLength })}
              value={question.maxLength}
            />
          </div>
          <p className="text-muted-foreground text-xs">{t("rangeHint")}</p>
        </div>
      ) : null}

      {question.type === "file" ? (
        <p className="text-muted-foreground text-xs">
          {t("fileHint", {
            count: MAX_FILES_PER_QUESTION,
            size: MAX_FILE_BYTES / 1024 / 1024,
          })}
        </p>
      ) : null}

      {question.type === "time" && question.role === "eventTime" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={id("after")}>{t("afterTime")}</Label>
            <Input
              id={id("after")}
              onChange={(event) =>
                onChange({ afterTime: event.target.value || null })
              }
              type="time"
              value={question.afterTime ?? ""}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={id("product")}>{t("afterTimeAdds")}</Label>
            <ProductSelect
              emptyLabel={t("noPrice")}
              id={id("product")}
              onChange={(productId) => onChange({ productId })}
              products={products}
              value={question.productId}
            />
          </div>
          <p className="text-muted-foreground text-xs sm:col-span-2">
            {t("afterTimeHint")}
          </p>
        </div>
      ) : null}

      {earlier.length > 0 || question.showIf ? (
        <div className="border-t pt-4">
          <ConditionEditor
            condition={question.showIf}
            earlier={earlier}
            id={id("show-if")}
            label={t("showIf")}
            onChange={(showIf) => onChange({ showIf })}
          />
        </div>
      ) : null}
    </div>
  );
}

function questionChips(question: FormQuestion, t: (key: string) => string) {
  const priced =
    Boolean(question.productId) ||
    question.options.some((option) => option.productId || option.adjust);
  return [
    question.role ? { kind: "role", label: t(`roles.${question.role}`) } : null,
    priced ? { kind: "price", label: t("priced") } : null,
    question.showIf ? { kind: "plain", label: t("conditional") } : null,
    question.required ? { kind: "plain", label: t("requiredChip") } : null,
  ].filter((chip): chip is { kind: string; label: string } => Boolean(chip));
}

function copyText(text: string) {
  return navigator.clipboard.writeText(text);
}

/**
 * Edits a booking form: its sections and questions, what each answer means,
 * and which answers add products. Changes save as a draft by themselves;
 * customers see them once the form is published.
 */
export function BookingFormBuilder({
  initialContent,
  products,
  title,
  slug,
  publicUrl,
  qrCode,
  whatsAppUrl,
  published,
  hasUnpublishedChanges,
  brand,
  today,
  settingsUrl,
  availabilities,
  availabilityId,
  hasWorkflow,
  stats,
}: {
  initialContent: BookingFormContent;
  products: BuilderProduct[];
  title: string;
  slug: string;
  publicUrl: string;
  /** A PNG data URL of the link's QR code, once the form is published. */
  qrCode: string | null;
  whatsAppUrl: string;
  published: { version: number } | null;
  hasUnpublishedChanges: boolean;
  brand: BookingFormBrand;
  today: string;
  settingsUrl: string;
  availabilities: BuilderAvailability[];
  availabilityId: string | null;
  /** Whether responses follow a workflow, which automatic outcomes need. */
  hasWorkflow: boolean;
  /** The last few weeks' views, starts and responses, once published. */
  stats: {
    days: number;
    views: number;
    starts: number;
    submissions: number;
  } | null;
}) {
  const { t } = useTranslation("bookings", { keyPrefix: "builder" });
  const [content, setContent] = useState(initialContent);
  const [selected, setSelected] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [changed, setChanged] = useState(hasUnpublishedChanges);
  const [slugValue, setSlugValue] = useState(slug);
  const [copied, setCopied] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [cautionInput, setCautionInput] = useState(
    initialContent.settings.cautionMinor === null
      ? ""
      : minorUnitsToMajorString(
          initialContent.settings.cautionMinor,
          products[0]?.currency ?? DEFAULT_CURRENCY,
        ),
  );
  const save = useFetcher<ActionData>();
  const publish = useFetcher<ActionData>();
  const discard = useFetcher<ActionData>();
  const slugFetcher = useFetcher<ActionData>();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(content);
  latest.current = content;

  // A discard reloads the page's data: start again from it. Other reloads
  // (publishing, availability) leave the edits on screen alone.
  const handledDiscard = useRef<ActionData | undefined>(undefined);
  useEffect(() => {
    if (!discard.data?.ok || handledDiscard.current === discard.data) return;
    handledDiscard.current = discard.data;
    setContent(initialContent);
    setChanged(hasUnpublishedChanges);
    setDirty(false);
    setConfirmDiscard(false);
    setCautionInput(
      initialContent.settings.cautionMinor === null
        ? ""
        : minorUnitsToMajorString(
            initialContent.settings.cautionMinor,
            products[0]?.currency ?? DEFAULT_CURRENCY,
          ),
    );
  }, [discard.data, initialContent, hasUnpublishedChanges, products]);

  const productIds = useMemo(
    () => new Set(products.map((product) => product.id)),
    [products],
  );
  const problems = useMemo(
    () => publishProblems(content, productIds, { hasWorkflow }),
    [content, productIds, hasWorkflow],
  );
  const serverProblems =
    publish.data && !publish.data.ok ? (publish.data.problems ?? []) : [];
  const shownProblems = serverProblems.length > 0 ? serverProblems : problems;
  const problemQuestions = new Set(
    shownProblems.map((problem) => problem.questionId).filter(Boolean),
  );

  const submitDraft = (next: BookingFormContent) => {
    save.submit(
      { content: JSON.stringify(next), intent: SAVE_FORM_DRAFT_INTENT },
      { method: "POST" },
    );
    setDirty(false);
  };

  const update = (next: BookingFormContent) => {
    setContent(next);
    setDirty(true);
    setChanged(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => submitDraft(latest.current), 700);
  };

  // Save what's pending before leaving the page.
  useEffect(() => {
    const flush = (event: BeforeUnloadEvent) => {
      if (!dirty) return;
      event.preventDefault();
    };
    window.addEventListener("beforeunload", flush);
    return () => window.removeEventListener("beforeunload", flush);
  }, [dirty]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  useEffect(() => {
    if (publish.data?.ok) setChanged(false);
  }, [publish.data]);

  const earlier = useMemo(() => questionsBefore(content), [content]);
  const takenRoles = new Set(
    allQuestions(content).flatMap((question) =>
      question.role ? [question.role] : [],
    ),
  );

  const setSections = (sections: FormSection[]) =>
    update({ ...content, sections });
  const updateSection = (sectionId: string, patch: Partial<FormSection>) =>
    setSections(
      content.sections.map((section) =>
        section.id === sectionId ? { ...section, ...patch } : section,
      ),
    );
  const updateQuestion = (questionId: string, patch: Partial<FormQuestion>) =>
    setSections(
      content.sections.map((section) => ({
        ...section,
        questions: section.questions.map((question) =>
          question.id === questionId ? { ...question, ...patch } : question,
        ),
      })),
    );
  const moveQuestion = (sectionId: string, index: number, by: number) => {
    const section = content.sections.find((entry) => entry.id === sectionId);
    if (!section) return;
    const questions = [...section.questions];
    const [moved] = questions.splice(index, 1);
    if (!moved) return;
    questions.splice(index + by, 0, moved);
    updateSection(sectionId, { questions });
  };
  const moveSection = (index: number, by: number) => {
    const sections = [...content.sections];
    const [moved] = sections.splice(index, 1);
    if (!moved) return;
    sections.splice(index + by, 0, moved);
    setSections(sections);
  };
  const addQuestion = (sectionId: string, type: QuestionType) => {
    const question = newQuestion(type);
    const section = content.sections.find((entry) => entry.id === sectionId);
    if (!section) return;
    updateSection(sectionId, { questions: [...section.questions, question] });
    setSelected(question.id);
  };

  const currency = products[0]?.currency ?? DEFAULT_CURRENCY;
  const usedProducts = new Set(
    allQuestions(content).flatMap((question) =>
      [
        question.productId,
        ...question.options.map((option) => option.productId),
      ].filter((value): value is string => Boolean(value)),
    ),
  );
  const previewPrices = Object.fromEntries(
    products
      .filter((product) => usedProducts.has(product.id))
      .map((product) => [
        product.id,
        { amountMinor: product.unitPriceMinor, currency: product.currency },
      ]),
  );

  const status =
    save.state !== "idle" || dirty
      ? t("saving")
      : save.data && !save.data.ok
        ? t("saveFailed")
        : t("saved");
  const publishing = publish.state !== "idle";

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-medium text-2xl tracking-tight">
            {title}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-muted-foreground text-xs">
            <Badge variant={published ? "secondary" : "outline"}>
              {published
                ? t("publishedVersion", { version: published.version })
                : t("notPublished")}
            </Badge>
            {changed && published ? (
              <span>{t("unpublishedChanges")}</span>
            ) : null}
            <span aria-live="polite">{status}</span>
          </div>
          {stats ? (
            <p className="pt-1 text-muted-foreground text-xs tabular-nums">
              {t("stats.summary", {
                days: stats.days,
                starts: stats.starts,
                submissions: stats.submissions,
                views: stats.views,
              })}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild size="sm" variant="ghost">
            <Link to={settingsUrl}>
              <SettingsIcon aria-hidden="true" />
              {t("settings")}
            </Link>
          </Button>
          {published && changed ? (
            confirmDiscard ? (
              <span className="flex items-center gap-1">
                <discard.Form method="POST">
                  <input
                    name="intent"
                    type="hidden"
                    value={DISCARD_FORM_DRAFT_INTENT}
                  />
                  <Button size="sm" type="submit" variant="destructive">
                    {t("discardConfirm")}
                  </Button>
                </discard.Form>
                <Button
                  onClick={() => setConfirmDiscard(false)}
                  size="sm"
                  variant="ghost"
                >
                  {t("keepEditing")}
                </Button>
              </span>
            ) : (
              <Button
                onClick={() => setConfirmDiscard(true)}
                size="sm"
                variant="outline"
              >
                {t("discard")}
              </Button>
            )
          ) : null}
          <Button
            disabled={
              publishing ||
              problems.length > 0 ||
              (Boolean(published) && !changed)
            }
            onClick={() => {
              if (timer.current) clearTimeout(timer.current);
              publish.submit(
                {
                  content: JSON.stringify(latest.current),
                  intent: PUBLISH_FORM_INTENT,
                },
                { method: "POST" },
              );
              setDirty(false);
            }}
            size="sm"
          >
            {publishing ? <Spinner /> : null}
            {publishing ? t("publishing") : t("publish")}
          </Button>
        </div>
      </header>

      {shownProblems.length > 0 ? (
        <div className="flex gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-amber-900 text-sm dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
          <TriangleAlertIcon
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0"
          />
          <div className="flex flex-col gap-1">
            <p className="font-medium">{t("problemsTitle")}</p>
            <ul className="list-disc pl-4">
              {shownProblems.map((problem, index) => (
                <li key={`${problem.code}-${problem.questionId ?? index}`}>
                  {problem.questionId ? (
                    <button
                      className="underline underline-offset-2"
                      onClick={() => setSelected(problem.questionId ?? null)}
                      type="button"
                    >
                      {t(`problems.${problem.code}`)}
                    </button>
                  ) : (
                    t(`problems.${problem.code}`)
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-4">
          <section className="flex flex-col gap-4 rounded-xl border bg-card p-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="form-address">{t("address")}</Label>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-muted-foreground text-sm">
                  {publicUrl.replace(/[^/]+$/, "")}
                </span>
                <Input
                  className="w-56"
                  id="form-address"
                  onChange={(event) =>
                    setSlugValue(event.target.value.toLowerCase())
                  }
                  value={slugValue}
                />
                {slugValue !== slug ? (
                  <slugFetcher.Form method="POST">
                    <input
                      name="intent"
                      type="hidden"
                      value={CHANGE_FORM_SLUG_INTENT}
                    />
                    <input name="slug" type="hidden" value={slugValue} />
                    <Button size="sm" type="submit" variant="outline">
                      {t("saveAddress")}
                    </Button>
                  </slugFetcher.Form>
                ) : published ? (
                  <>
                    <Button
                      onClick={() => {
                        copyText(publicUrl).then(
                          () => {
                            setCopied(true);
                            setTimeout(() => setCopied(false), 2000);
                          },
                          () => setCopied(false),
                        );
                      }}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      {copied ? (
                        <CheckIcon aria-hidden="true" />
                      ) : (
                        <CopyIcon aria-hidden="true" />
                      )}
                      {copied ? t("copied") : t("copyLink")}
                    </Button>
                    <Button asChild size="sm" variant="ghost">
                      <a href={publicUrl} rel="noreferrer" target="_blank">
                        <ExternalLinkIcon aria-hidden="true" />
                        {t("open")}
                      </a>
                    </Button>
                    <Button asChild size="sm" variant="ghost">
                      <a href={whatsAppUrl} rel="noreferrer" target="_blank">
                        <MessageCircleIcon aria-hidden="true" />
                        {t("shareWhatsApp")}
                      </a>
                    </Button>
                    {qrCode ? (
                      <Button asChild size="sm" variant="ghost">
                        <a download={`${slug}-qr-code.png`} href={qrCode}>
                          <QrCodeIcon aria-hidden="true" />
                          {t("downloadQr")}
                        </a>
                      </Button>
                    ) : null}
                  </>
                ) : null}
              </div>
              {slugFetcher.data && !slugFetcher.data.ok ? (
                <p className="text-destructive text-xs" role="alert">
                  {t(
                    slugFetcher.data.error === "taken"
                      ? "slugErrors.taken"
                      : "slugErrors.invalid",
                  )}
                </p>
              ) : (
                <p className="text-muted-foreground text-xs">
                  {t("addressHint")}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="form-intro">{t("intro")}</Label>
              <Textarea
                id="form-intro"
                onChange={(event) =>
                  update({ ...content, intro: event.target.value })
                }
                rows={2}
                value={content.intro}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="form-thanks">{t("thanks")}</Label>
                <Textarea
                  id="form-thanks"
                  onChange={(event) =>
                    update({ ...content, thanks: event.target.value })
                  }
                  rows={2}
                  value={content.thanks}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="form-caution">
                  {t("caution", { currency })}
                </Label>
                <Input
                  id="form-caution"
                  inputMode="decimal"
                  onBlur={() => {
                    const trimmed = cautionInput.trim();
                    const minor = trimmed
                      ? majorToMinorUnits(trimmed.replaceAll(",", ""), currency)
                      : null;
                    const valid =
                      minor === null || (Number.isInteger(minor) && minor > 0);
                    update({
                      ...content,
                      settings: {
                        ...content.settings,
                        cautionMinor: valid ? minor : null,
                      },
                    });
                    if (!valid) setCautionInput("");
                  }}
                  onChange={(event) => setCautionInput(event.target.value)}
                  placeholder="0"
                  value={cautionInput}
                />
                <p className="text-muted-foreground text-xs">
                  {t("cautionHint")}
                </p>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="form-price-display">{t("priceDisplay")}</Label>
                <select
                  className={selectClass}
                  id="form-price-display"
                  onChange={(event) => {
                    const priceDisplay = PRICE_DISPLAYS.find(
                      (value) => value === event.target.value,
                    );
                    if (!priceDisplay) return;
                    update({
                      ...content,
                      settings: { ...content.settings, priceDisplay },
                    });
                  }}
                  value={content.settings.priceDisplay}
                >
                  {PRICE_DISPLAYS.map((value) => (
                    <option key={value} value={value}>
                      {t(`priceDisplays.${value}`)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label htmlFor="form-outcome">{t("outcome")}</Label>
                <select
                  className={cn(selectClass, "sm:max-w-sm")}
                  id="form-outcome"
                  onChange={(event) => {
                    const outcome = FORM_OUTCOMES.find(
                      (value) => value === event.target.value,
                    );
                    if (!outcome) return;
                    update({
                      ...content,
                      settings: { ...content.settings, outcome },
                    });
                  }}
                  value={content.settings.outcome}
                >
                  {FORM_OUTCOMES.map((value) => (
                    <option key={value} value={value}>
                      {t(`outcomes.${value}`)}
                    </option>
                  ))}
                </select>
                <p className="text-muted-foreground text-xs">
                  {t(`outcomeHints.${content.settings.outcome}`)}
                </p>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="form-closes-on">{t("closesOn")}</Label>
                <Input
                  id="form-closes-on"
                  min={today}
                  onChange={(event) =>
                    update({
                      ...content,
                      settings: {
                        ...content.settings,
                        closesOn: event.target.value || null,
                      },
                    })
                  }
                  type="date"
                  value={content.settings.closesOn ?? ""}
                />
                <p className="text-muted-foreground text-xs">
                  {t("closesOnHint")}
                </p>
              </div>
            </div>
          </section>

          <BookingFormAvailability
            availabilities={availabilities}
            availabilityId={availabilityId}
            today={today}
          />

          {content.sections.map((section, sectionIndex) => (
            <section
              aria-label={
                section.title ||
                t("sectionNumber", { number: sectionIndex + 1 })
              }
              className="flex flex-col gap-3 rounded-xl border bg-card p-4"
              key={section.id}
            >
              <div className="flex items-start gap-2">
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <Input
                    aria-label={t("sectionTitle")}
                    className="font-medium"
                    onChange={(event) =>
                      updateSection(section.id, { title: event.target.value })
                    }
                    placeholder={t("sectionNumber", {
                      number: sectionIndex + 1,
                    })}
                    value={section.title}
                  />
                  <Input
                    aria-label={t("sectionDescription")}
                    onChange={(event) =>
                      updateSection(section.id, {
                        description: event.target.value,
                      })
                    }
                    placeholder={t("sectionDescriptionPlaceholder")}
                    value={section.description}
                  />
                  {(earlier.get(section.id)?.length ?? 0) > 0 ||
                  section.showIf ? (
                    <ConditionEditor
                      condition={section.showIf}
                      earlier={earlier.get(section.id) ?? []}
                      id={`section-${section.id}-show-if`}
                      label={t("showSection")}
                      onChange={(showIf) =>
                        updateSection(section.id, { showIf })
                      }
                    />
                  ) : null}
                </div>
                <div className="flex items-center">
                  <Button
                    aria-label={t("moveSectionUp")}
                    disabled={sectionIndex === 0}
                    onClick={() => moveSection(sectionIndex, -1)}
                    size="icon-sm"
                    type="button"
                    variant="ghost"
                  >
                    <ArrowUpIcon aria-hidden="true" />
                  </Button>
                  <Button
                    aria-label={t("moveSectionDown")}
                    disabled={sectionIndex === content.sections.length - 1}
                    onClick={() => moveSection(sectionIndex, 1)}
                    size="icon-sm"
                    type="button"
                    variant="ghost"
                  >
                    <ArrowDownIcon aria-hidden="true" />
                  </Button>
                  <Button
                    aria-label={t("removeSection")}
                    disabled={content.sections.length === 1}
                    onClick={() =>
                      setSections(
                        content.sections.filter(
                          (entry) => entry.id !== section.id,
                        ),
                      )
                    }
                    size="icon-sm"
                    type="button"
                    variant="ghost"
                  >
                    <Trash2Icon aria-hidden="true" />
                  </Button>
                </div>
              </div>

              <ol className="flex flex-col gap-2">
                {section.questions.map((question, index) => {
                  const open = selected === question.id;
                  const chips = questionChips(question, (key) =>
                    t(key as never),
                  );
                  return (
                    <li
                      className={cn(
                        "rounded-lg border bg-background",
                        open && "border-primary ring-1 ring-primary",
                        problemQuestions.has(question.id) &&
                          !open &&
                          "border-amber-400",
                      )}
                      key={question.id}
                    >
                      <div className="flex items-center gap-2 p-3">
                        <button
                          aria-expanded={open}
                          className="flex min-w-0 flex-1 items-center gap-2 text-left"
                          onClick={() => setSelected(open ? null : question.id)}
                          type="button"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium text-sm">
                              {question.label.trim() || t("untitledQuestion")}
                            </span>
                            <span className="flex flex-wrap items-center gap-1 pt-0.5 text-muted-foreground text-xs">
                              {t(`types.${question.type}`)}
                              {chips.map((chip) => (
                                <span
                                  className={cn(
                                    "rounded px-1.5 py-px font-mono text-[11px]",
                                    chip.kind === "role" &&
                                      "bg-primary/10 text-primary",
                                    chip.kind === "price" &&
                                      "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
                                    chip.kind === "plain" && "bg-muted",
                                  )}
                                  key={chip.label}
                                >
                                  {chip.label}
                                </span>
                              ))}
                            </span>
                          </span>
                          <ChevronDownIcon
                            aria-hidden="true"
                            className={cn(
                              "size-4 shrink-0 transition-transform",
                              open && "rotate-180",
                            )}
                          />
                        </button>
                        <div className="flex items-center">
                          <Button
                            aria-label={t("moveQuestionUp")}
                            disabled={index === 0}
                            onClick={() => moveQuestion(section.id, index, -1)}
                            size="icon-sm"
                            type="button"
                            variant="ghost"
                          >
                            <ArrowUpIcon aria-hidden="true" />
                          </Button>
                          <Button
                            aria-label={t("moveQuestionDown")}
                            disabled={index === section.questions.length - 1}
                            onClick={() => moveQuestion(section.id, index, 1)}
                            size="icon-sm"
                            type="button"
                            variant="ghost"
                          >
                            <ArrowDownIcon aria-hidden="true" />
                          </Button>
                          <Button
                            aria-label={t("removeQuestion")}
                            onClick={() =>
                              updateSection(section.id, {
                                questions: section.questions.filter(
                                  (entry) => entry.id !== question.id,
                                ),
                              })
                            }
                            size="icon-sm"
                            type="button"
                            variant="ghost"
                          >
                            <Trash2Icon aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                      {open ? (
                        <div className="px-3 pb-3">
                          <QuestionEditor
                            earlier={earlier.get(question.id) ?? []}
                            onChange={(patch) =>
                              updateQuestion(question.id, patch)
                            }
                            products={products}
                            question={question}
                            takenRoles={takenRoles}
                          />
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ol>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    className="self-start"
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    <PlusIcon aria-hidden="true" />
                    {t("addQuestion")}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {QUESTION_TYPES.map((type) => (
                    <DropdownMenuItem
                      key={type}
                      onSelect={() => addQuestion(section.id, type)}
                    >
                      {t(`types.${type}`)}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </section>
          ))}

          <Button
            className="self-start"
            onClick={() => setSections([...content.sections, newSection()])}
            type="button"
            variant="outline"
          >
            <PlusIcon aria-hidden="true" />
            {t("addSection")}
          </Button>
          {products.length === 0 ? (
            <p className="text-muted-foreground text-sm">{t("noProducts")}</p>
          ) : null}
        </div>

        <aside
          aria-label={t("preview")}
          className="flex flex-col gap-2 lg:sticky lg:top-4"
        >
          <p className="text-muted-foreground text-xs">{t("previewHint")}</p>
          <div className="rounded-[28px] border bg-muted p-3">
            <div className="max-h-[78vh] overflow-y-auto rounded-2xl">
              <BookingFormView
                brand={brand}
                content={content}
                focusQuestionId={selected}
                preview
                prices={previewPrices}
                title={title}
                today={today}
              />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
