import {
  ArrowRightIcon,
  CheckIcon,
  CreditCardIcon,
  FileTextIcon,
  ReceiptIcon,
  SparklesIcon,
} from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import { Trans, useTranslation } from "react-i18next";
import { href, Link } from "react-router";

import { Badge } from "~/components/ui/badge";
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
        className="-z-10 absolute inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-size-[56px_56px] opacity-40 mask-[radial-gradient(ellipse_70%_55%_at_50%_0%,black,transparent)]"
      />
      <div
        aria-hidden="true"
        className="-z-10 -translate-x-1/2 absolute -top-48 left-1/2 size-[42rem] rounded-full bg-accent-pink/10 blur-3xl"
      />

      <div className="container mx-auto grid grid-cols-1 items-center gap-16 px-4 lg:grid-cols-[1fr_1.05fr]">
        <div className="text-center lg:text-left">
          <Badge
            className="mb-6 rounded-full border-accent-pink/25 bg-accent-pink/10 px-3 py-1 text-accent-pink"
            variant="outline"
          >
            <SparklesIcon className="size-3.5" />
            {t("badge")}
          </Badge>

          <h1 className="text-balance font-semibold text-4xl tracking-tight sm:text-6xl">
            <Trans
              components={{ 1: <span className="text-accent-pink" /> }}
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
              className="bg-accent-pink text-white hover:bg-accent-pink/90"
              size="lg"
            >
              <Link to={href("/register")}>
                {t("cta.primary")}
                <ArrowRightIcon />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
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
      <div className="relative rounded-2xl border bg-card p-5 shadow-2xl shadow-black/5 sm:p-6 dark:shadow-black/40">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted font-semibold text-muted-foreground text-sm">
            AO
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{t("dealTitle")}</p>
            <p className="truncate text-muted-foreground text-sm">
              {t("customer")} · {t("workflow")}
            </p>
          </div>
          <Badge variant="outline">{t("open")}</Badge>
        </div>

        <ol className="mt-6 space-y-1">
          {MOCK_STEPS.map((step) => (
            <li
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5",
                step.state === "active" && "bg-muted/60",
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
                  step.state === "active" && "font-medium",
                )}
              >
                {t(`steps.${step.key}`)}
              </span>
              <span
                className={cn(
                  "text-xs",
                  step.state === "active"
                    ? "font-medium text-accent-pink"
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
      <div className="-right-2 -bottom-6 absolute w-72 rounded-xl border bg-card p-4 shadow-xl sm:-right-10 sm:-bottom-10 dark:shadow-black/40">
        <div className="flex items-center gap-2 text-muted-foreground text-xs">
          <SparklesIcon className="size-3.5 text-accent-pink" />
          {t("assistantName")}
        </div>
        <div className="mt-3 ml-auto w-fit max-w-[80%] rounded-lg rounded-br-sm bg-foreground px-3 py-1.5 text-background text-xs">
          {t("assistantPrompt")}
        </div>
        <div className="mt-2 rounded-lg border bg-surface-sunken p-3">
          <div className="flex items-center justify-between">
            <span className="font-medium text-xs">{t("draftDoc")}</span>
            <span className="font-semibold text-xs">{money(234_500_000)}</span>
          </div>
          <div className="mt-2.5 flex items-center gap-1.5 font-medium text-[11px] text-positive-ink">
            <CheckIcon className="size-3" strokeWidth={3} />
            {t("draftReady")}
          </div>
        </div>
      </div>

      {/* A payment landing by itself. */}
      <div className="-left-2 -top-5 absolute hidden items-center gap-3 rounded-xl border bg-card px-4 py-3 shadow-xl sm:flex sm:-left-8 dark:shadow-black/40">
        <span className="flex size-8 items-center justify-center rounded-full bg-positive-soft text-positive-ink">
          <CheckIcon className="size-4" strokeWidth={3} />
        </span>
        <div>
          <p className="font-medium text-sm">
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
      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-positive text-white">
        <CheckIcon className="size-3" strokeWidth={3} />
      </span>
    );
  }
  if (state === "active") {
    return (
      <span className="relative flex size-5 shrink-0 items-center justify-center">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent-pink/30 motion-reduce:animate-none" />
        <span className="relative size-2.5 rounded-full bg-accent-pink" />
      </span>
    );
  }
  return (
    <span className="size-5 shrink-0 rounded-full border-2 border-muted-foreground/30 border-dashed" />
  );
}
