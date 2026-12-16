import {
  CalendarCheckIcon,
  CheckIcon,
  CoinsIcon,
  LinkIcon,
  QrCodeIcon,
} from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import { useTranslation } from "react-i18next";

import { formatMoney } from "~/features/organizations/dashboard/dashboard-format";

const POINTS = [
  { icon: CoinsIcon, key: "priced" },
  { icon: CalendarCheckIcon, key: "availability" },
  { icon: QrCodeIcon, key: "share" },
] as const satisfies ReadonlyArray<{
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  key: string;
}>;

export function BookingForms() {
  const { t } = useTranslation("landing", { keyPrefix: "bookingForms" });

  return (
    <section className="py-24 sm:py-32">
      <div className="container mx-auto grid grid-cols-1 items-center gap-16 px-4 lg:grid-cols-2">
        <FormScene />

        <div className="order-first lg:order-last">
          <span className="inline-flex items-center rounded-full border-2 border-foreground bg-card px-3 py-1 font-mono font-semibold text-brand text-xs shadow-[2px_2px_0_0_var(--foreground)]">
            {t("eyebrow")}
          </span>
          <h2 className="mt-4 text-balance font-extrabold text-3xl tracking-tight sm:text-4xl">
            {t("title")}
          </h2>
          <p className="mt-4 max-w-lg text-pretty text-lg text-muted-foreground">
            {t("description")}
          </p>

          <ul className="mt-10 space-y-5">
            {POINTS.map((point) => (
              <li className="flex items-start gap-4" key={point.key}>
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border-2 border-foreground bg-brand-accent/15 text-brand shadow-[2px_2px_0_0_var(--foreground)]">
                  <point.icon aria-hidden="true" className="size-5" />
                </span>
                <div>
                  <h3 className="font-bold">
                    {t(`points.${point.key}.title`)}
                  </h3>
                  <p className="mt-1 text-muted-foreground text-sm leading-relaxed">
                    {t(`points.${point.key}.description`)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/** A public booking form, and the priced response it turns into. */
function FormScene() {
  const { t, i18n } = useTranslation("landing", {
    keyPrefix: "bookingForms.mock",
  });
  const money = (amountMinor: number) =>
    formatMoney({ amountMinor, currency: "NGN", locale: i18n.language });

  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-md">
      {/* The customer's form. */}
      <div className="overflow-hidden rounded-2xl border-2 border-foreground bg-card shadow-[8px_8px_0_0_var(--foreground)]">
        <div className="flex items-center gap-2 border-b-2 border-foreground px-5 py-3.5">
          <div className="flex size-6 items-center justify-center rounded-md bg-foreground font-bold text-[10px] text-background">
            EH
          </div>
          <span className="font-semibold text-sm">{t("business")}</span>
        </div>
        <div className="space-y-4 p-5">
          <p className="font-semibold text-sm">{t("question")}</p>
          <div className="space-y-2">
            <div className="flex items-center justify-between rounded-lg border-2 border-foreground bg-brand-accent/10 px-3 py-2.5 text-sm shadow-[2px_2px_0_0_var(--foreground)]">
              <span className="font-medium">{t("optionOn")}</span>
              <span className="text-muted-foreground text-xs tabular-nums">
                {money(35_000_000)}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg border-2 border-foreground/30 px-3 py-2.5 text-sm">
              <span>{t("optionOff")}</span>
              <span className="text-muted-foreground text-xs tabular-nums">
                {money(45_000_000)}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-lg border-2 border-foreground/30 px-3 py-2.5 text-muted-foreground text-sm">
            <CalendarCheckIcon className="size-4" />
            {t("date")}
          </div>
          <div className="rounded-lg border-2 border-foreground bg-brand-accent py-2 text-center font-semibold text-on-brand-accent text-sm shadow-[3px_3px_0_0_var(--foreground)]">
            {t("send")}
          </div>
        </div>
      </div>

      {/* The response, priced and in the inbox. */}
      <div className="-bottom-8 -right-3 absolute w-60 rotate-2 rounded-xl border-2 border-foreground bg-card p-4 shadow-[6px_6px_0_0_var(--foreground)] sm:-right-10">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-sm">{t("responseName")}</span>
          <span className="rounded-full border-2 border-foreground px-2 py-0.5 font-semibold text-[10px]">
            {t("responseNew")}
          </span>
        </div>
        <div className="mt-3 space-y-1.5 text-xs">
          <div className="flex justify-between">
            <span className="text-muted-foreground">{t("responseItem")}</span>
            <span className="tabular-nums">{money(35_000_000)}</span>
          </div>
          <div className="flex justify-between border-t-2 border-foreground/10 pt-1.5 font-semibold">
            <span>{t("responseTotal")}</span>
            <span className="tabular-nums">{money(40_000_000)}</span>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-1.5 font-semibold text-[11px] text-positive-ink">
          <CheckIcon className="size-3" strokeWidth={3} />
          {t("responsePriced")}
        </div>
      </div>

      <div className="-left-3 -top-4 absolute hidden -rotate-2 items-center gap-2 rounded-full border-2 border-foreground bg-card px-3 py-1.5 text-xs shadow-[4px_4px_0_0_var(--foreground)] sm:flex">
        <LinkIcon className="size-3.5 text-muted-foreground" />
        <span className="font-mono">{t("link")}</span>
      </div>
    </div>
  );
}
