import {
  ArrowRightIcon,
  CheckIcon,
  CreditCardIcon,
  FileTextIcon,
  ReceiptIcon,
  SparklesIcon,
  WorkflowIcon,
} from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import { Trans, useTranslation } from "react-i18next";
import { href, Link } from "react-router";

import { Button } from "~/components/ui/button";
import { formatMoney } from "~/features/organizations/dashboard/dashboard-format";
import { cn } from "~/lib/utils";

type StepState = "done" | "active" | "pending";

const MOCK_STEPS = [
  { icon: FileTextIcon, key: "quote", note: "accepted", state: "done" },
  { icon: FileTextIcon, key: "invoice", note: "sent", state: "done" },
  { icon: CreditCardIcon, key: "payment", note: null, state: "active" },
  { icon: ReceiptIcon, key: "receipt", note: "automatic", state: "pending" },
] as const satisfies ReadonlyArray<{
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  key: string;
  note: string | null;
  state: StepState;
}>;

export function Hero() {
  const { t } = useTranslation("landing", { keyPrefix: "hero" });

  return (
    <section className="relative isolate overflow-hidden pt-32 pb-24 sm:pt-40 lg:pb-32">
      <div
        aria-hidden="true"
        className="-z-10 absolute inset-0 bg-[linear-gradient(to_right,color-mix(in_oklab,var(--foreground)_14%,transparent)_1px,transparent_1px),linear-gradient(to_bottom,color-mix(in_oklab,var(--foreground)_14%,transparent)_1px,transparent_1px)] bg-size-[56px_56px] mask-[radial-gradient(ellipse_90%_75%_at_50%_0%,black_40%,transparent)]"
      />
      {/* Flat colour blocks with hard borders — neo-brutalist scenery. */}
      <div
        aria-hidden="true"
        className="-z-10 absolute -top-16 -right-10 size-64 rotate-12 rounded-3xl border-2 border-foreground/70 bg-brand-accent/20"
      />
      <div
        aria-hidden="true"
        className="-z-10 absolute top-44 -left-16 size-40 -rotate-6 rounded-3xl border-2 border-foreground/70 bg-brand-deep/20"
      />

      <div className="container mx-auto grid grid-cols-1 items-center gap-16 px-4 lg:grid-cols-[1fr_1.05fr]">
        <div className="text-center lg:text-left">
          <span className="mb-6 inline-flex items-center gap-2 rounded-full border-2 border-foreground bg-card px-3.5 py-1.5 font-semibold text-sm shadow-[3px_3px_0_0_var(--foreground)]">
            <WorkflowIcon className="size-3.5 text-brand" />
            {t("badge")}
          </span>

          <h1 className="text-balance font-extrabold text-4xl tracking-tight sm:text-6xl">
            <Trans
              components={{
                1: (
                  <span className="-mx-1 -rotate-1 inline-block rounded-lg border-2 border-foreground bg-brand-accent px-2 text-on-brand-accent shadow-[3px_3px_0_0_var(--foreground)]" />
                ),
              }}
              i18nKey="hero.title"
              ns="landing"
            />
          </h1>

          <p className="mx-auto mt-6 max-w-xl text-pretty text-lg text-muted-foreground lg:mx-0">
            {t("description")}
          </p>

          <div className="mt-10 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start">
            <Button
              asChild
              className="border-2 border-foreground bg-brand-accent text-on-brand-accent shadow-[4px_4px_0_0_var(--foreground)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:bg-brand-accent/90 hover:shadow-[2px_2px_0_0_var(--foreground)]"
              size="lg"
            >
              <Link to={href("/register")}>
                {t("cta.primary")}
                <ArrowRightIcon />
              </Link>
            </Button>
            <Button
              asChild
              className="border-2 border-foreground bg-card text-foreground shadow-[4px_4px_0_0_var(--foreground)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[2px_2px_0_0_var(--foreground)]"
              size="lg"
              variant="outline"
            >
              <Link to="/#how-it-works">{t("cta.secondary")}</Link>
            </Button>
          </div>
          <p className="mt-4 text-muted-foreground text-sm">{t("note")}</p>
        </div>

        <HeroScene />
      </div>
    </section>
  );
}

/** The product at a glance: a deal running itself, with the assistant beside it. */
function HeroScene() {
  const { t, i18n } = useTranslation("landing", { keyPrefix: "hero.mock" });
  const money = (amountMinor: number) =>
    formatMoney({ amountMinor, currency: "NGN", locale: i18n.language });

  return (
    <div
      aria-hidden="true"
      className="relative mx-auto w-full max-w-xl pb-16 sm:pb-24 lg:pb-8"
    >
      <div className="relative rounded-2xl border-2 border-foreground bg-card p-5 shadow-[8px_8px_0_0_var(--foreground)] sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-foreground bg-brand-accent font-bold text-sm text-on-brand-accent">
            AO
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{t("dealTitle")}</p>
            <p className="truncate text-muted-foreground text-sm">
              {t("customer")} · {t("workflow")}
            </p>
          </div>
          <span className="rounded-full border-2 border-foreground px-2.5 py-0.5 font-semibold text-xs">
            {t("open")}
          </span>
        </div>

        <ol className="mt-6 space-y-2">
          {MOCK_STEPS.map((step) => (
            <li
              className={cn(
                "flex items-center gap-3 rounded-xl border-2 px-3 py-2.5",
                step.state === "active"
                  ? "border-foreground bg-brand-accent/10 shadow-[3px_3px_0_0_var(--foreground)]"
                  : "border-transparent",
              )}
              key={step.key}
            >
              <StepMarker state={step.state} />
              <step.icon
                className={cn(
                  "size-4 shrink-0",
                  step.state === "pending"
                    ? "text-muted-foreground/60"
                    : "text-muted-foreground",
                )}
              />
              <span
                className={cn(
                  "flex-1 text-sm",
                  step.state === "pending" && "text-muted-foreground",
                  step.state === "active" && "font-semibold",
                )}
              >
                {t(`steps.${step.key}`)}
              </span>
              <span
                className={cn(
                  "text-xs",
                  step.state === "active"
                    ? "font-semibold text-brand"
                    : "text-muted-foreground",
                )}
              >
                {step.note ? t(`states.${step.note}`) : money(85_000_000)}
              </span>
            </li>
          ))}
        </ol>
      </div>

      {/* The assistant, drafting for a booking: AI as a co-star up front. */}
      <div className="-right-2 -bottom-6 absolute w-72 rotate-2 rounded-xl border-2 border-foreground bg-card p-4 shadow-[6px_6px_0_0_var(--foreground)] sm:-right-10 sm:-bottom-10">
        <div className="flex items-center gap-2 font-semibold text-muted-foreground text-xs">
          <SparklesIcon className="size-3.5 text-brand" />
          {t("assistantName")}
        </div>
        <div className="mt-3 ml-auto w-fit max-w-[80%] rounded-lg rounded-br-sm border-2 border-foreground bg-foreground px-3 py-1.5 text-background text-xs">
          {t("assistantPrompt")}
        </div>
        <div className="mt-2 rounded-lg border-2 border-foreground bg-surface-sunken p-3">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-xs">{t("draftDoc")}</span>
            <span className="font-bold text-xs">{money(234_500_000)}</span>
          </div>
          <div className="mt-2.5 flex items-center gap-1.5 font-semibold text-[11px] text-positive-ink">
            <CheckIcon className="size-3" strokeWidth={3} />
            {t("draftReady")}
          </div>
        </div>
      </div>

      {/* A payment landing by itself. */}
      <div className="-left-2 -top-5 absolute hidden -rotate-2 items-center gap-3 rounded-xl border-2 border-foreground bg-card px-4 py-3 shadow-[5px_5px_0_0_var(--foreground)] sm:flex sm:-left-8">
        <span className="flex size-8 items-center justify-center rounded-full border-2 border-foreground bg-emerald-400 text-emerald-950">
          <CheckIcon className="size-4" strokeWidth={3} />
        </span>
        <div>
          <p className="font-semibold text-sm">
            {t("paid", { amount: money(85_000_000) })}
          </p>
          <p className="text-muted-foreground text-xs">{t("paidNote")}</p>
        </div>
      </div>
    </div>
  );
}

function StepMarker({ state }: { state: StepState }) {
  if (state === "done") {
    return (
      <span className="flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-foreground bg-emerald-400 text-emerald-950">
        <CheckIcon className="size-3" strokeWidth={3} />
      </span>
    );
  }
  if (state === "active") {
    return (
      <span className="relative flex size-5 shrink-0 items-center justify-center">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand-accent/40 motion-reduce:animate-none" />
        <span className="relative size-3 rounded-full border-2 border-foreground bg-brand-accent" />
      </span>
    );
  }
  return (
    <span className="size-5 shrink-0 rounded-full border-2 border-muted-foreground/40 border-dashed" />
  );
}
