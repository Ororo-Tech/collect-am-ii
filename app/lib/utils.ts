import type { ClassValue } from "clsx";
import { clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge only knows Tailwind's stock scales. Without this it reads
 * Moto's type sizes (`text-caption`) as colours and drops one of
 * `text-caption text-ink-muted`, and never lets `h-auto` beat `h-control-sm`.
 * Keep these lists in step with the Moto tokens in `app/app.css`.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      shadow: ["hairline", "raised", "float", "overlay", "sheet"],
      spacing: ["control-sm", "control-md", "control-lg", "control-xl"],
      text: [
        "display-xl",
        "display-l",
        "kpi",
        "title-l",
        "title-m",
        "title-s",
        "body-l",
        "body",
        "caption",
        "micro",
        "label-caps",
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
