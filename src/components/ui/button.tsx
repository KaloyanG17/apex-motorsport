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
    "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-full",
    "font-sans text-sm font-extrabold tracking-[0.02em]",
    "transition-[background-color,color,transform,box-shadow] duration-[var(--dur-2)] ease-[var(--ease-bounce)]",
    "focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-focus",
    "disabled:pointer-events-none disabled:opacity-45 aria-disabled:pointer-events-none aria-disabled:opacity-45",
    "[&_svg]:size-4 [&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        primary:
          "border-2 border-[#101421] bg-accent text-white shadow-[-3px_3px_0_0_#101421] hover:-translate-y-0.5 hover:translate-x-0.5 hover:shadow-[-5px_5px_0_0_#101421] active:translate-x-0 active:translate-y-0 active:shadow-[-1px_1px_0_0_#101421]",
        secondary:
          "border-2 border-[#101421] bg-white text-[#101421] shadow-[-3px_3px_0_0_#101421] hover:-translate-y-0.5 hover:translate-x-0.5 hover:bg-sun-soft hover:shadow-[-5px_5px_0_0_#101421] active:translate-x-0 active:translate-y-0 active:shadow-[-1px_1px_0_0_#101421]",
        outline: "border-2 border-line-strong bg-transparent text-ink-1 hover:bg-surface-2",
        ghost: "text-ink-2 hover:bg-surface-2 hover:text-ink-1",
        danger:
          "border-2 border-[#101421] bg-[#ffe1de] text-danger shadow-[-3px_3px_0_0_#101421] hover:-translate-y-0.5 hover:translate-x-0.5 hover:shadow-[-5px_5px_0_0_#101421]",
        link: "h-auto px-0 text-ink-1 underline decoration-2 decoration-accent underline-offset-4 hover:text-accent",
      },
      size: {
        sm: "h-9 px-4 text-xs",
        md: "h-11 px-5",
        lg: "h-13 px-7 text-base",
        icon: "h-10 w-10 p-0",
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
