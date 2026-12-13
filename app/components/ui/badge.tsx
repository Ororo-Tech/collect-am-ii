import type { VariantProps } from "class-variance-authority";
import { cva } from "class-variance-authority";
import { Slot as SlotPrimitive } from "radix-ui";
import type * as React from "react";

import { cn } from "~/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center justify-center rounded-sm border px-2 py-[3px] text-micro font-medium w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1 [&>svg]:pointer-events-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive transition-[color,box-shadow] overflow-hidden",
  {
    defaultVariants: {
      variant: "default",
    },
    variants: {
      variant: {
        critical:
          "border-transparent bg-critical-soft text-critical-ink [&>svg]:text-critical",
        default:
          "border-transparent bg-action text-on-action [a&]:hover:bg-action/88",
        destructive:
          "border-transparent bg-critical-soft text-critical-ink [&>svg]:text-critical",
        info: "border-transparent bg-info-soft text-info-ink [&>svg]:text-info",
        outline:
          "border-line text-ink [a&]:hover:bg-surface-muted [&>svg]:text-ink-muted",
        positive:
          "border-transparent bg-positive-soft text-positive-ink [&>svg]:text-positive",
        secondary:
          "border-transparent bg-surface-muted text-ink-secondary [a&]:hover:bg-surface-selected [&>svg]:text-ink-muted",
        warning:
          "border-transparent bg-warning-soft text-warning-ink [&>svg]:text-warning",
      },
    },
  },
);

function Badge({
  className,
  variant,
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? SlotPrimitive.Slot : "span";

  return (
    <Comp
      className={cn(badgeVariants({ variant }), className)}
      data-slot="badge"
      {...props}
    />
  );
}

export { Badge, badgeVariants };
