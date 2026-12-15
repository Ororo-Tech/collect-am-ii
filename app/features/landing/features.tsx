import {
  HandCoinsIcon,
  HistoryIcon,
  LayoutDashboardIcon,
  MailIcon,
  PackageIcon,
  PaletteIcon,
  UsersIcon,
} from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import { useTranslation } from "react-i18next";

import { cn } from "~/lib/utils";

const FEATURES = [
  {
    chip: "bg-accent-pink/15 text-accent-pink",
    ghost: "text-accent-pink/10",
    icon: HandCoinsIcon,
    key: "caution",
    wide: true,
  },
  {
    chip: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
    ghost: "text-sky-500/10",
    icon: LayoutDashboardIcon,
    key: "dashboard",
    wide: true,
  },
  {
    chip: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    ghost: "text-emerald-500/10",
    icon: PackageIcon,
    key: "products",
    wide: false,
  },
  {
    chip: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
    ghost: "text-amber-500/10",
    icon: HistoryIcon,
    key: "timeline",
    wide: false,
  },
  {
    chip: "bg-accent-orange/15 text-accent-orange",
    ghost: "text-accent-orange/10",
    icon: UsersIcon,
    key: "team",
    wide: true,
  },
  {
    chip: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
    ghost: "text-violet-500/10",
    icon: PaletteIcon,
    key: "templates",
    wide: true,
  },
  {
    chip: "bg-accent-pink/15 text-accent-pink",
    ghost: "text-accent-pink/10",
    icon: MailIcon,
    key: "emails",
    wide: true,
  },
] as const satisfies ReadonlyArray<{
  chip: string;
  ghost: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  key: string;
  wide: boolean;
}>;

export function Features() {
  const { t } = useTranslation("landing", { keyPrefix: "features" });

  return (
    <section className="scroll-mt-20 py-24 sm:py-32" id="features">
      <div className="container mx-auto px-4">
        <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
          <span className="inline-flex items-center rounded-full border-2 border-foreground bg-card px-3 py-1 font-mono font-semibold text-accent-pink text-xs shadow-[2px_2px_0_0_var(--foreground)]">
            {t("eyebrow")}
          </span>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">
            {t("title")}
          </h2>
        </div>

        <ul className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feature) => (
            <li
              className={cn(
                "group relative overflow-hidden rounded-2xl border-2 border-foreground bg-card p-6 shadow-[6px_6px_0_0_var(--foreground)]",
                feature.wide && "lg:col-span-2",
              )}
              key={feature.key}
            >
              {feature.wide ? (
                <feature.icon
                  aria-hidden="true"
                  className={cn(
                    "absolute -right-6 -bottom-6 size-40",
                    feature.ghost,
                  )}
                />
              ) : null}
              <div
                className={cn(
                  "flex size-11 items-center justify-center rounded-xl border-2 border-foreground shadow-[2px_2px_0_0_var(--foreground)]",
                  feature.chip,
                )}
              >
                <feature.icon aria-hidden="true" className="size-5" />
              </div>
              <h3 className="mt-5 font-bold">
                {t(`items.${feature.key}.title`)}
              </h3>
              <p
                className={cn(
                  "text-muted-foreground relative mt-2 text-sm leading-relaxed",
                  feature.wide && "max-w-md",
                )}
              >
                {t(`items.${feature.key}.description`)}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
