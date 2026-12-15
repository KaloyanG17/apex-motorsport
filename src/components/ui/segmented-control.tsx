"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface SegmentedOption<V extends string = string> {
  value: V;
  label: ReactNode;
  /** extra screen-reader / tooltip description, e.g. "Articles mentioning any selected driver" */
  description?: string;
  disabled?: boolean;
}

/**
 * Small exclusive choice (2–4 options), e.g. ANY / ALL match mode, Drivers / Constructors.
 * ARIA radiogroup: one tab stop, arrows move + select, Home/End jump. Controlled or uncontrolled.
 */
export function SegmentedControl<V extends string = string>({
  options,
  value,
  defaultValue,
  onChange,
  label,
  size = "md",
  className,
}: {
  options: SegmentedOption<V>[];
  value?: V;
  defaultValue?: V;
  onChange?: (value: V) => void;
  /** accessible name of the group (required) */
  label: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const uid = useId();
  const reduce = useReducedMotion();
  const [inner, setInner] = useState<V | undefined>(defaultValue ?? options[0]?.value);
  const current = value ?? inner;
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const hasChecked = options.some((o) => o.value === current);
  const firstEnabled = options.findIndex((o) => !o.disabled);

  const select = (v: V) => {
    if (value === undefined) setInner(v);
    if (v !== current) onChange?.(v);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const enabled = options.map((o, i) => (o.disabled ? -1 : i)).filter((i) => i >= 0);
    const idx = options.findIndex((o) => o.value === current);
    const pos = enabled.indexOf(idx);
    let next: number | undefined;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = enabled[(pos + 1) % enabled.length];
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = enabled[(pos - 1 + enabled.length) % enabled.length];
    else if (e.key === "Home") next = enabled[0];
    else if (e.key === "End") next = enabled[enabled.length - 1];
    if (next === undefined) return;
    e.preventDefault();
    select(options[next].value);
    refs.current[next]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn(
        "inline-flex items-stretch rounded-sm border border-line-strong bg-surface-1 p-0.5",
        size === "sm" ? "h-8" : "h-9",
        className,
      )}
    >
      {options.map((o, i) => {
        const checked = o.value === current;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            title={o.description}
            disabled={o.disabled}
            tabIndex={checked || (!hasChecked && i === firstEnabled) ? 0 : -1}
            onClick={() => select(o.value)}
            className={cn(
              "relative isolate flex items-center justify-center rounded-[1px] px-3 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors duration-[var(--dur-1)] ease-apex",
              "focus-visible:outline-offset-0 disabled:cursor-not-allowed disabled:opacity-40",
              checked ? "text-surface-0" : "text-ink-2 hover:text-ink-1",
            )}
          >
            {checked && (
              <motion.span
                layoutId={reduce ? undefined : `${uid}-seg`}
                aria-hidden
                className="absolute inset-0 -z-10 rounded-[1px] bg-ink-1"
                transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
              />
            )}
            {o.label}
            {o.description && <span className="sr-only">, {o.description}</span>}
          </button>
        );
      })}
    </div>
  );
}
