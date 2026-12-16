"use client";

import { cloneElement, isValidElement, useEffect, useId, useRef, useState, type ReactElement, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const sides = {
  top: "bottom-full left-1/2 mb-2 -translate-x-1/2",
  bottom: "top-full left-1/2 mt-2 -translate-x-1/2",
  left: "right-full top-1/2 mr-2 -translate-y-1/2",
  right: "left-full top-1/2 ml-2 -translate-y-1/2",
} as const;

/**
 * Lightweight tooltip (no positioning engine). Shows on hover and keyboard focus, hides on Escape
 * (WCAG 1.4.13), and links itself to the trigger with aria-describedby.
 * The child MUST be a single focusable element (button, a). Tooltips supplement — never hide
 * essential information or actions in them; on touch they are not reachable.
 */
export function Tooltip({
  content,
  side = "top",
  delay = 350,
  className,
  children,
}: {
  content: ReactNode;
  side?: keyof typeof sides;
  /** ms before showing on hover (focus shows immediately) */
  delay?: number;
  className?: string;
  children: ReactElement<{ "aria-describedby"?: string }>;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const show = (wait: number) => {
    if (timer.current) clearTimeout(timer.current);
    if (wait <= 0) return setOpen(true);
    timer.current = setTimeout(() => setOpen(true), wait);
  };
  const hide = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setOpen(false);
  };

  const trigger = isValidElement(children)
    ? cloneElement(children, {
        "aria-describedby": [children.props["aria-describedby"], id].filter(Boolean).join(" "),
      })
    : children;

  return (
    <span
      className="relative inline-flex"
      onPointerEnter={(e) => e.pointerType === "mouse" && show(delay)}
      onPointerLeave={hide}
      onFocus={() => show(0)}
      onBlur={hide}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.stopPropagation();
          hide();
        }
      }}
    >
      {trigger}
      <span
        id={id}
        role="tooltip"
        className={cn(
          "pointer-events-none absolute z-[var(--z-popover)] w-max max-w-64 rounded-[10px] border-2 border-line-strong bg-sun-soft px-2.5 py-1 text-xs font-semibold leading-snug text-ink-1 shadow-[var(--shadow-sticker-sm)]",
          "transition-[opacity,transform] duration-[var(--dur-2)] ease-apex",
          open ? "opacity-100" : "invisible opacity-0",
          sides[side],
          className,
        )}
      >
        {content}
      </span>
    </span>
  );
}
