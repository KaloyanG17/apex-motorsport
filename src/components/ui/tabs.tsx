"use client";

import { motion, useReducedMotion } from "framer-motion";
import { createContext, use, useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Accessible tabs (WAI-ARIA tabs pattern), URL-agnostic.
 * - Uncontrolled: <Tabs defaultValue="drivers">
 * - Controlled:   <Tabs value={v} onValueChange={setV}> — e.g. sync to the URL yourself with router.replace.
 * Keyboard: ←/→ move (automatic activation by default), Home/End, Enter/Space in manual mode.
 * For tabs that should be real navigations (separate URLs), render links in a <nav> instead.
 */
type Ctx = {
  baseId: string;
  value: string | undefined;
  setValue: (v: string) => void;
  activation: "automatic" | "manual";
  reduce: boolean;
};
const TabsCtx = createContext<Ctx | null>(null);
function useTabs() {
  const c = use(TabsCtx);
  if (!c) throw new Error("Tabs components must be used inside <Tabs>");
  return c;
}
const tabId = (base: string, v: string) => `${base}-tab-${v}`;
const panelId = (base: string, v: string) => `${base}-panel-${v}`;

export function Tabs({
  value,
  defaultValue,
  onValueChange,
  activation = "automatic",
  className,
  children,
}: {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  activation?: "automatic" | "manual";
  className?: string;
  children: ReactNode;
}) {
  const baseId = useId();
  const reduce = useReducedMotion() ?? false;
  const [inner, setInner] = useState(defaultValue);
  const current = value ?? inner;
  const setValue = (v: string) => {
    if (value === undefined) setInner(v);
    if (v !== current) onValueChange?.(v);
  };
  return (
    <TabsCtx value={{ baseId, value: current, setValue, activation, reduce }}>
      <div className={className}>{children}</div>
    </TabsCtx>
  );
}

export function TabList({
  label,
  className,
  children,
  size = "md",
}: {
  /** accessible name, e.g. "Standings type" */
  label: string;
  className?: string;
  children: ReactNode;
  size?: "sm" | "md";
}) {
  const { activation } = useTabs();
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const tabs = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)'));
    const i = tabs.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    let n: number | undefined;
    if (e.key === "ArrowRight") n = (i + 1) % tabs.length;
    else if (e.key === "ArrowLeft") n = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = tabs.length - 1;
    if (n === undefined) return;
    e.preventDefault();
    tabs[n].focus();
    if (activation === "automatic") tabs[n].click();
  };
  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
      data-size={size}
      className={cn(
        "relative flex items-center gap-2 overflow-x-auto px-1 pt-1 pb-2 [scrollbar-width:none]",
        size === "sm" ? "text-xs" : "text-sm",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Tab({
  value,
  disabled,
  className,
  children,
  count,
}: {
  value: string;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
  /** optional count rendered as a small mono number */
  count?: number;
}) {
  const { baseId, value: current, setValue, reduce } = useTabs();
  const selected = current === value;
  return (
    <button
      type="button"
      role="tab"
      id={tabId(baseId, value)}
      aria-selected={selected}
      aria-controls={panelId(baseId, value)}
      tabIndex={selected || current === undefined ? 0 : -1}
      disabled={disabled}
      onClick={() => setValue(value)}
      className={cn(
        "relative isolate flex shrink-0 items-center gap-2 rounded-full border-2 border-line-strong px-4 py-1.5 font-bold shadow-sticker-sm",
        "transition-colors duration-[var(--dur-1)] ease-apex focus-visible:-outline-offset-2",
        "disabled:cursor-not-allowed disabled:opacity-40",
        selected ? "text-white" : "bg-surface-1 text-ink-1 hover:bg-sun-soft",
        className,
      )}
    >
      {children}
      {count != null && <span className={cn("rounded-full px-1.5 text-[11px] tabular", selected ? "bg-white/20" : "bg-surface-2")}>{count}</span>}
      {selected && (
        <motion.span
          aria-hidden
          layoutId={reduce ? undefined : `${baseId}-indicator`}
          transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
          className="absolute inset-[-2px] -z-10 rounded-full border-2 border-line-strong bg-[#101421]"
        />
      )}
    </button>
  );
}

export function TabPanel({
  value,
  keepMounted = false,
  className,
  children,
}: {
  value: string;
  /** keep inactive panel in the DOM (hidden) — e.g. to preserve 3D canvas state */
  keepMounted?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const { baseId, value: current } = useTabs();
  const selected = current === value;
  if (!selected && !keepMounted) return null;
  return (
    <div
      role="tabpanel"
      id={panelId(baseId, value)}
      aria-labelledby={tabId(baseId, value)}
      hidden={!selected}
      tabIndex={0}
      className={cn("pt-4 focus-visible:outline-offset-4", className)}
    >
      {children}
    </div>
  );
}
