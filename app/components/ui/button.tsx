import type { VariantProps } from "class-variance-authority";
import { cva } from "class-variance-authority";
import { Slot as SlotPrimitive } from "radix-ui";
import type * as React from "react";

import { cn } from "~/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md border border-transparent text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
  {
    defaultVariants: {
      size: "default",
      variant: "default",
    },
    variants: {
      size: {
        default: "h-control-md px-3.5 has-[>svg]:px-3",
        icon: "size-control-md",
        "icon-lg": "size-control-lg",
        "icon-sm": "size-control-sm rounded-[9px]",
        lg: "h-control-lg px-4 text-[15px] has-[>svg]:px-3.5",
        sm: "h-control-sm gap-1.5 rounded-[9px] px-3 text-[13px] has-[>svg]:px-2.5",
      },
      variant: {
        default: "bg-action text-on-action hover:bg-action/88",
        destructive:
          "bg-surface-panel text-critical-ink border-line-control shadow-hairline hover:bg-critical hover:border-critical hover:text-white focus-visible:ring-critical/40",
        ghost: "text-ink-secondary hover:bg-surface-muted hover:text-ink",
        link: "text-ink underline underline-offset-4 decoration-line-control hover:decoration-ink",
        outline:
          "bg-surface-panel text-ink border-line-control shadow-hairline hover:bg-surface-sunken",
        secondary: "bg-surface-muted text-ink hover:bg-surface-selected",
      },
    },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? SlotPrimitive.Slot : "button";

  return (
    <Comp
      className={cn(buttonVariants({ className, size, variant }))}
      data-slot="button"
      {...props}
    />
  );
}

export { Button, buttonVariants };
