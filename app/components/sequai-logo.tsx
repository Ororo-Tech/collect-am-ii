import type { ComponentProps } from "react";

import { cn } from "~/lib/utils";
import {
  SEQUAI_LOGO_DARK_MODE_URL,
  SEQUAI_LOGO_URL,
} from "~/utils/static-assets";

export function SequaiLogo({ className, ...props }: ComponentProps<"img">) {
  return (
    <>
      <img
        alt="Sequai"
        className={cn("h-8 w-auto dark:hidden", className)}
        src={SEQUAI_LOGO_URL}
        {...props}
      />
      <img
        alt="Sequai"
        className={cn("hidden h-8 w-auto dark:block", className)}
        src={SEQUAI_LOGO_DARK_MODE_URL}
        {...props}
      />
    </>
  );
}
