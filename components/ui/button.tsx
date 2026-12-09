import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// shadcn/ui-style button. Add more shadcn components with `npx shadcn@latest add <name>`.
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors " +
    "disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 " +
    "focus-visible:outline-primary min-h-11",
  {
      variants: {
          variant: {
              default: "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90",
              outline: "border border-border bg-card hover:border-primary/40 hover:bg-muted",
              ghost: "hover:bg-muted",
          },
          size: { default: "px-4 py-2", lg: "px-6 py-3 text-base", sm: "px-3 py-1.5 min-h-9" },
      },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export function Button({
  className, variant, size, ...props
}: ComponentProps<"button"> & VariantProps<typeof buttonVariants>) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export { buttonVariants };
