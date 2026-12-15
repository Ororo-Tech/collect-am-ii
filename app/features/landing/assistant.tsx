import { CheckIcon, FileTextIcon, SparklesIcon } from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import { useTranslation } from "react-i18next";

import { formatMoney } from "~/features/organizations/dashboard/dashboard-format";

const POINTS = ["draft", "answer", "build"] as const;

const BUBBLES = [
  { from: "user", key: "ask" },
  { from: "assistant", key: "reply" },
] as const satisfies ReadonlyArray<{ from: "user" | "assistant"; key: string }>;

export function Assistant() {
  const { t } = useTranslation("landing", { keyPrefix: "assistant" });
  const icons: Record<
    (typeof POINTS)[number],
    ComponentType<SVGProps<SVGSVGElement>>
  > = {
    answer: SparklesIcon,
    build: FileTextIcon,
    draft: CheckIcon,
  };

  return (
    <section
      className="scroll-mt-20 border-foreground border-y-2 bg-accent-pink/[0.06] py-24 sm:py-32"
      id="assistant"
    >
      <div className="container mx-auto grid grid-cols-1 items-center gap-16 px-4 lg:grid-cols-2">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border-2 border-foreground bg-card px-3 py-1 font-mono font-semibold text-accent-pink text-xs shadow-[2px_2px_0_0_var(--foreground)]">
            <SparklesIcon className="size-3.5" />
            {t("eyebrow")}
          </span>
          <h2 className="mt-4 text-balance font-extrabold text-3xl tracking-tight sm:text-4xl">
            {t("title")}
          </h2>
          <p className="mt-4 max-w-lg text-pretty text-lg text-muted-foreground">
            {t("description")}
          </p>

          <ul className="mt-10 space-y-5">
            {POINTS.map((point) => {
              const Icon = icons[point];
              return (
                <li className="flex items-start gap-4" key={point}>
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border-2 border-foreground bg-accent-pink/15 text-accent-pink shadow-[2px_2px_0_0_var(--foreground)]">
                    <Icon aria-hidden="true" className="size-5" />
                  </span>
                  <div>
                    <h3 className="font-bold">{t(`points.${point}.title`)}</h3>
                    <p className="mt-1 text-muted-foreground text-sm leading-relaxed">
                      {t(`points.${point}.description`)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <ChatScene />
      </div>
    </section>
  );
}

/** A short exchange with the assistant, ending in a draft it prepared. */
function ChatScene() {
  const { t, i18n } = useTranslation("landing", {
    keyPrefix: "assistant.mock",
  });
  const money = (amountMinor: number) =>
    formatMoney({ amountMinor, currency: "NGN", locale: i18n.language });

  return (
    <div
      aria-hidden="true"
      className="mx-auto w-full max-w-md overflow-hidden rounded-2xl border-2 border-foreground bg-card shadow-[8px_8px_0_0_var(--foreground)]"
    >
      <div className="flex items-center gap-2 border-b-2 border-foreground px-5 py-3.5">
        <SparklesIcon className="size-4 text-accent-pink" />
        <span className="font-semibold text-sm">{t("title")}</span>
      </div>

      <div className="space-y-4 p-5">
        {BUBBLES.map((bubble) =>
          bubble.from === "user" ? (
            <div
              className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm border-2 border-foreground bg-foreground px-3.5 py-2 text-background text-sm"
              key={bubble.key}
            >
              {t(bubble.key)}
            </div>
          ) : (
            <div
              className="w-fit max-w-[90%] text-muted-foreground text-sm leading-relaxed"
              key={bubble.key}
            >
              {t(bubble.key)}
            </div>
          ),
        )}

        {/* The draft the assistant prepared, waiting for a tap on Send. */}
        <div className="rounded-xl border-2 border-foreground bg-surface-sunken p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold text-sm">{t("draftTitle")}</p>
              <p className="text-muted-foreground text-xs">
                {t("draftCustomer")}
              </p>
            </div>
            <span className="font-bold text-sm tabular-nums">
              {money(234_500_000)}
            </span>
          </div>
          <div className="mt-3 flex gap-2">
            <div className="flex-1 rounded-lg border-2 border-foreground bg-accent-pink py-1.5 text-center font-semibold text-white text-xs shadow-[2px_2px_0_0_var(--foreground)]">
              {t("review")}
            </div>
            <div className="rounded-lg border-2 border-foreground bg-card px-3 py-1.5 text-center font-semibold text-xs">
              {t("edit")}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
