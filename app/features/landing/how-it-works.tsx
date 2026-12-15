import {
  CheckIcon,
  CreditCardIcon,
  FileTextIcon,
  MousePointerClickIcon,
  PlusIcon,
  ReceiptIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

const STEPS = ["workflow", "deal", "run"] as const;

/** A flat tint per card header, for playful variety. */
const STEP_TINTS: Record<(typeof STEPS)[number], string> = {
  deal: "bg-accent-orange/20",
  run: "bg-emerald-400/20",
  workflow: "bg-accent-pink/20",
};

export function HowItWorks() {
  const { t } = useTranslation("landing", { keyPrefix: "howItWorks" });
  const visuals: Record<(typeof STEPS)[number], ReactNode> = {
    deal: <DealVisual />,
    run: <RunVisual />,
    workflow: <WorkflowVisual />,
  };

  return (
    <section className="scroll-mt-20 py-24 sm:py-32" id="how-it-works">
      <div className="container mx-auto px-4">
        <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
          <span className="inline-flex items-center rounded-full border-2 border-foreground bg-card px-3 py-1 font-mono font-semibold text-accent-pink text-xs shadow-[2px_2px_0_0_var(--foreground)]">
            {t("eyebrow")}
          </span>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">
            {t("title")}
          </h2>
        </div>

        <ol className="mt-16 grid gap-6 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li
              className="flex flex-col overflow-hidden rounded-2xl border-2 border-foreground bg-card shadow-[6px_6px_0_0_var(--foreground)]"
              key={step}
            >
              <div
                aria-hidden="true"
                className={`flex h-44 items-center justify-center border-b-2 border-foreground p-6 ${STEP_TINTS[step]}`}
              >
                {visuals[step]}
              </div>
              <div className="p-6">
                <p className="text-accent-pink font-mono text-xs font-semibold">
                  0{index + 1}
                </p>
                <h3 className="mt-2 text-lg font-bold">
                  {t(`steps.${step}.title`)}
                </h3>
                <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
                  {t(`steps.${step}.description`)}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Node({ children }: { children: ReactNode }) {
  return (
    <div className="bg-card flex size-11 items-center justify-center rounded-xl border-2 border-foreground shadow-[2px_2px_0_0_var(--foreground)]">
      {children}
    </div>
  );
}

/** A small canvas of steps joined by lines. */
function WorkflowVisual() {
  return (
    <div className="flex items-center">
      <Node>
        <FileTextIcon className="size-5 text-sky-500" />
      </Node>
      <span className="bg-foreground h-0.5 w-5" />
      <Node>
        <CreditCardIcon className="size-5 text-emerald-600" />
      </Node>
      <span className="bg-foreground h-0.5 w-5" />
      <Node>
        <ReceiptIcon className="size-5 text-amber-500" />
      </Node>
      <span className="bg-foreground h-0.5 w-5" />
      <div className="text-muted-foreground flex size-11 items-center justify-center rounded-xl border-2 border-dashed border-muted-foreground/50">
        <PlusIcon className="size-4" />
      </div>
    </div>
  );
}

/** A draft document's first lines. */
function DealVisual() {
  return (
    <div className="bg-card w-full max-w-60 space-y-2 rounded-xl border-2 border-foreground p-4 shadow-[3px_3px_0_0_var(--foreground)]">
      <div className="bg-foreground/80 h-2 w-16 rounded-full" />
      <div className="flex items-center justify-between pt-1">
        <div className="bg-muted-foreground/30 h-2 w-24 rounded-full" />
        <div className="bg-muted-foreground/30 h-2 w-10 rounded-full" />
      </div>
      <div className="flex items-center justify-between">
        <div className="bg-muted-foreground/30 h-2 w-20 rounded-full" />
        <div className="bg-muted-foreground/30 h-2 w-8 rounded-full" />
      </div>
      <div className="flex items-center justify-between border-t-2 border-foreground/10 pt-2">
        <div className="bg-foreground/60 h-2 w-10 rounded-full" />
        <div className="bg-accent-pink h-2 w-14 rounded-full" />
      </div>
    </div>
  );
}

/** Steps ticking off by themselves. */
function RunVisual() {
  return (
    <div className="relative w-full max-w-60 space-y-2">
      {[0, 1, 2].map((row) => (
        <div
          className="bg-card flex items-center gap-2 rounded-lg border-2 border-foreground px-3 py-2 shadow-[2px_2px_0_0_var(--foreground)]"
          key={row}
        >
          {row < 2 ? (
            <span className="flex size-4 items-center justify-center rounded-full border border-foreground bg-emerald-400 text-emerald-950">
              <CheckIcon className="size-2.5" strokeWidth={3} />
            </span>
          ) : (
            <span className="bg-accent-pink size-2.5 rounded-full border border-foreground" />
          )}
          <div className="bg-muted-foreground/30 h-2 flex-1 rounded-full" />
        </div>
      ))}
      <MousePointerClickIcon className="text-foreground absolute -right-3 -bottom-3 size-5" />
    </div>
  );
}
