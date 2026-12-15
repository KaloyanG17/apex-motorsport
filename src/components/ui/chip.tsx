"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { Children, isValidElement, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Filter chip — sharp, compact, optional team-colour bar / avatar, optional remove button.
 * The remove button has an explicit aria-label ("Remove filter: Max Verstappen").
 * Wrap a list of chips in <ChipGroup> to get enter/exit motion and list semantics.
 */
export function Chip({
  children,
  color,
  leading,
  onRemove,
  removeLabel,
  selected = false,
  disabled = false,
  size = "md",
  className,
}: {
  children: ReactNode;
  /** team / championship colour bar */
  color?: string | null;
  /** avatar / icon slot */
  leading?: ReactNode;
  onRemove?: () => void;
  /** accessible label for the remove button; defaults to "Remove {children}" when children is a string */
  removeLabel?: string;
  selected?: boolean;
  disabled?: boolean;
  size?: "sm" | "md";
  className?: string;
}) {
  const label = removeLabel ?? (typeof children === "string" ? `Remove ${children}` : "Remove");
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-sm border text-ink-1",
        size === "sm" ? "h-6 text-xs" : "h-7 text-[13px]",
        selected ? "border-ink-3 bg-surface-3" : "border-line-strong bg-surface-2",
        color || leading ? "pl-1" : "pl-2",
        onRemove ? "pr-0" : "pr-2",
        disabled && "opacity-50",
        className,
      )}
    >
      {color && <span aria-hidden className="h-3.5 w-[3px] shrink-0" style={{ backgroundColor: color }} />}
      {leading}
      <span className="truncate font-medium">{children}</span>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          disabled={disabled}
          aria-label={label}
          className={cn(
            "grid h-full shrink-0 place-items-center border-l border-line-strong text-ink-3 transition-colors duration-[var(--dur-1)] hover:bg-surface-3 hover:text-ink-1 focus-visible:outline-offset-0",
            size === "sm" ? "w-6" : "w-7",
          )}
        >
          <X aria-hidden className="size-3.5" strokeWidth={2.25} />
        </button>
      )}
    </span>
  );
}

/**
 * Animated list of chips. Children must have stable `key`s. Exits collapse width so neighbours
 * slide in; disabled under reduced motion.
 */
export function ChipGroup({
  children,
  label,
  className,
}: {
  children: ReactNode;
  /** accessible name for the list, e.g. "Active filters" */
  label?: string;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const items = Children.toArray(children).filter(isValidElement);
  return (
    <ul aria-label={label} className={cn("flex flex-wrap items-center gap-1.5", className)}>
      <AnimatePresence initial={false} mode="popLayout">
        {items.map((child, i) => {
          const key = child.key ?? i;
          return (
            <motion.li
              key={key}
              layout={!reduce}
              initial={reduce ? false : { opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduce ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, scale: 0.92 }}
              transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
              className="flex"
            >
              {child}
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ul>
  );
}
