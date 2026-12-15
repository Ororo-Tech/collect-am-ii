import {
  CalendarCheckIcon,
  CheckIcon,
  CoinsIcon,
  LinkIcon,
  QrCodeIcon,
} from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import { useTranslation } from "react-i18next";

import { Badge } from "~/components/ui/badge";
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
            {POINTS.map((point) => (
              <li className="flex gap-3" key={point.key}>
                <point.icon
                  aria-hidden="true"
                  className="mt-0.5 size-5 shrink-0 text-accent-pink"
                />
                <div>
                  <h3 className="font-medium">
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
      <div className="overflow-hidden rounded-2xl border bg-card shadow-2xl shadow-black/5 dark:shadow-black/40">
        <div className="flex items-center gap-2 bg-foreground px-5 py-3 text-background">
          <div className="flex size-6 items-center justify-center rounded-md bg-background font-bold text-[10px] text-foreground">
            EH
          </div>
          <span className="font-medium text-sm">{t("business")}</span>
        </div>
        <div className="space-y-4 p-5">
          <p className="font-medium text-sm">{t("question")}</p>
          <div className="space-y-2">
            <div className="flex items-center justify-between rounded-lg border border-accent-pink bg-accent-pink/5 px-3 py-2.5 text-sm">
              <span>{t("optionOn")}</span>
              <span className="text-muted-foreground text-xs tabular-nums">
                {money(35_000_000)}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg border px-3 py-2.5 text-sm">
              <span>{t("optionOff")}</span>
              <span className="text-muted-foreground text-xs tabular-nums">
                {money(45_000_000)}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-lg border px-3 py-2.5 text-muted-foreground text-sm">
            <CalendarCheckIcon className="size-4" />
            {t("date")}
          </div>
          <div className="rounded-md bg-accent-pink py-2 text-center font-medium text-white text-sm">
            {t("send")}
          </div>
        </div>
      </div>

      {/* The response, priced and in the inbox. */}
      <div className="-bottom-8 -right-3 absolute w-60 rounded-xl border bg-card p-4 shadow-xl sm:-right-10 dark:shadow-black/40">
        <div className="flex items-center justify-between">
          <span className="font-medium text-sm">{t("responseName")}</span>
          <Badge variant="outline">{t("responseNew")}</Badge>
        </div>
        <div className="mt-3 space-y-1.5 text-xs">
          <div className="flex justify-between">
            <span className="text-muted-foreground">{t("responseItem")}</span>
            <span className="tabular-nums">{money(35_000_000)}</span>
          </div>
          <div className="flex justify-between border-t pt-1.5 font-medium">
            <span>{t("responseTotal")}</span>
            <span className="tabular-nums">{money(40_000_000)}</span>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-1.5 font-medium text-[11px] text-positive-ink">
          <CheckIcon className="size-3" strokeWidth={3} />
          {t("responsePriced")}
        </div>
      </div>

      <div className="-left-3 -top-4 absolute hidden items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-xs shadow-xl sm:flex dark:shadow-black/40">
        <LinkIcon className="size-3.5 text-muted-foreground" />
        <span className="font-mono">{t("link")}</span>
      </div>
    </div>
  );
}
