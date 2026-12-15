import { cva, type VariantProps } from "class-variance-authority";
import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import { Spinner } from "./spinner";

/**
 * SHARED PRIMITIVE — props contract stable; styling owned by UI/UX agent.
 * Variants: primary (one per view, signal accent) · secondary (default) · ghost · link · outline · danger.
 * Sizes: sm · md · lg · icon (always pass aria-label for icon buttons).
 * For links styled as buttons: <Link className={buttonVariants({ variant: "secondary" })} />.
 */
export const buttonVariants = cva(
  [
    "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-sm",
    "font-display text-sm font-semibold uppercase tracking-[0.06em] [font-variation-settings:'wdth'_88]",
    "transition-[background-color,border-color,color,transform] duration-[var(--dur-1)] ease-apex",
    "active:translate-y-px",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
    "disabled:pointer-events-none disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40",
    "[&_svg]:size-4 [&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        primary: "bg-accent-strong text-accent-ink hover:bg-accent",
        secondary: "border border-line-strong bg-surface-2 text-ink-1 hover:border-ink-4 hover:bg-surface-3",
        outline: "border border-line-strong bg-transparent text-ink-1 hover:border-ink-2",
        ghost: "text-ink-2 hover:bg-surface-2 hover:text-ink-1",
        danger: "border border-danger/50 bg-danger/10 text-danger hover:bg-danger/20",
        link: "h-auto px-0 text-ink-1 underline decoration-line-strong underline-offset-4 hover:decoration-accent active:translate-y-0",
      },
      size: {
        sm: "h-8 px-3 text-xs",
        md: "h-10 px-4",
        lg: "h-12 px-6 text-base",
        icon: "h-9 w-9 p-0",
      },
    },
    compoundVariants: [{ variant: "link", className: "h-auto px-0" }],
    defaultVariants: { variant: "secondary", size: "md" },
  },
);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  /** Shows a spinner, sets aria-busy and disables the button. Label stays for layout stability. */
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, loading = false, disabled, children, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <>
          <span className="invisible inline-flex items-center gap-2">{children}</span>
          <span className="absolute inset-0 grid place-items-center">
            <Spinner size="sm" label="Loading" />
          </span>
        </>
      ) : (
        children
      )}
    </button>
  ),
);
Button.displayName = "Button";
