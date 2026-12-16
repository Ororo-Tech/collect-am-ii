import { CheckIcon, ChevronLeftIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { href, Link, Outlet, useMatch } from "react-router";

import { Button } from "~/components/ui/button";
import { ThemeToggle } from "~/features/color-scheme/theme-toggle";
import { cn } from "~/lib/utils";
import { SEQUAI_LOGO_DARK_MODE_URL } from "~/utils/static-assets";

const STEPS = ["quote", "invoice", "payment", "receipt"] as const;

/** Flat, hard-edged stepped path of cards: an illustration, no images. */
function StepsIllustration() {
  const { t } = useTranslation("userAuthentication", {
    keyPrefix: "layout.steps",
  });

  return (
    <ol aria-hidden="true" className="relative flex flex-col gap-4">
      {STEPS.map((step, index) => {
        const last = index === STEPS.length - 1;
        return (
          <li
            className={cn(
              "relative flex w-56 items-center gap-3 rounded-xl border-2 border-foreground bg-card px-4 py-3 font-semibold text-foreground text-sm shadow-[5px_5px_0_0_var(--brand-accent)]",
              index === 1 && "ml-12",
              index === 2 && "ml-24",
              index === 3 && "ml-36",
            )}
            key={step}
          >
            <span
              className={cn(
                "flex size-7 items-center justify-center rounded-full border-2 border-foreground font-mono text-xs",
                last ? "bg-brand-accent text-on-brand-accent" : "bg-brand-soft",
              )}
            >
              {last ? <CheckIcon className="size-4" /> : index + 1}
            </span>
            {t(step)}
          </li>
        );
      })}
    </ol>
  );
}

export default function UserAuthenticationLayout() {
  const { t } = useTranslation("userAuthentication", { keyPrefix: "layout" });
  const { t: tCommon } = useTranslation("translation");
  const loginMatch = useMatch(href("/login"));
  const registerMatch = useMatch(href("/register"));

  return (
    <main className="relative md:h-screen md:overflow-hidden lg:grid lg:grid-cols-2">
      {/* Left side */}
      <div className="relative hidden h-full flex-col overflow-hidden border-foreground border-r-2 bg-brand-deep p-10 text-white lg:flex">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(to_right,rgb(255_255_255/0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgb(255_255_255/0.07)_1px,transparent_1px)] bg-size-[56px_56px]"
        />
        <Link
          className="relative flex items-center gap-2 font-semibold"
          to={href("/")}
        >
          <img
            alt={tCommon("appName")}
            className="h-12 w-auto"
            src={SEQUAI_LOGO_DARK_MODE_URL}
          />
        </Link>
        <div className="relative my-auto py-10">
          <StepsIllustration />
        </div>
        <div className="relative max-w-md space-y-3">
          <p className="text-3xl font-extrabold tracking-tight text-balance">
            {t("panelTitle")}
          </p>
          <p className="text-pretty text-white/70">{t("panelDescription")}</p>
        </div>
      </div>

      {/* Right side */}
      <div className="relative flex flex-col justify-center">
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(to_right,color-mix(in_oklab,var(--foreground)_6%,transparent)_1px,transparent_1px),linear-gradient(to_bottom,color-mix(in_oklab,var(--foreground)_6%,transparent)_1px,transparent_1px)] bg-size-[56px_56px] mask-[radial-gradient(ellipse_80%_70%_at_50%_40%,black_30%,transparent)]"
        />
        {(loginMatch || registerMatch) && (
          <>
            <Button
              asChild
              className="absolute top-7 left-5 z-10 border-2 border-foreground bg-card shadow-[3px_3px_0_0_var(--foreground)]"
              variant="outline"
            >
              <Link to={href("/")}>
                <ChevronLeftIcon />
                {t("home")}
              </Link>
            </Button>
            <div className="absolute top-7 right-5 z-10">
              <ThemeToggle />
            </div>
          </>
        )}
        <div className="relative flex min-h-screen flex-col justify-center p-4">
          <div className="mx-auto w-full max-w-sm">
            <Outlet />
          </div>
        </div>
      </div>
    </main>
  );
}
