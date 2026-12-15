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
      className="scroll-mt-20 border-accent-pink/15 border-y bg-accent-pink/[0.05] py-24 sm:py-32"
      id="assistant"
    >
      <div className="container mx-auto grid grid-cols-1 items-center gap-16 px-4 lg:grid-cols-2">
        <div>
          <p className="font-mono font-medium text-accent-pink text-sm">
            {t("eyebrow")}
          </p>
          <h2 className="mt-3 text-balance font-semibold text-3xl tracking-tight sm:text-4xl">
            {t("title")}
          </h2>
          <p className="mt-4 max-w-lg text-pretty text-lg text-muted-foreground">
            {t("description")}
          </p>

          <ul className="mt-10 space-y-5">
            {POINTS.map((point) => {
              const Icon = icons[point];
              return (
                <li className="flex gap-3" key={point}>
                  <Icon
                    aria-hidden="true"
                    className="mt-0.5 size-5 shrink-0 text-accent-pink"
                  />
                  <div>
                    <h3 className="font-medium">
                      {t(`points.${point}.title`)}
                    </h3>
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
      className="mx-auto w-full max-w-md overflow-hidden rounded-2xl border bg-card shadow-2xl shadow-black/5 dark:shadow-black/40"
    >
      <div className="flex items-center gap-2 border-b px-5 py-3.5">
        <SparklesIcon className="size-4 text-accent-pink" />
        <span className="font-medium text-sm">{t("title")}</span>
      </div>

      <div className="space-y-4 p-5">
        {BUBBLES.map((bubble) =>
          bubble.from === "user" ? (
            <div
              className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-foreground px-3.5 py-2 text-background text-sm"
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
        <div className="rounded-xl border bg-surface-sunken p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-sm">{t("draftTitle")}</p>
              <p className="text-muted-foreground text-xs">
                {t("draftCustomer")}
              </p>
            </div>
            <span className="font-semibold text-sm tabular-nums">
              {money(234_500_000)}
            </span>
          </div>
          <div className="mt-3 flex gap-2">
            <div className="flex-1 rounded-md bg-accent-pink py-1.5 text-center font-medium text-white text-xs">
              {t("review")}
            </div>
            <div className="rounded-md border px-3 py-1.5 text-center text-xs">
              {t("edit")}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
