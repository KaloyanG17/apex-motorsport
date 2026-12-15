"use client";

import Link from "next/link";
import { LogOut, User } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useSession, useSignOut } from "@/components/providers/use-session";
import { cn } from "@/lib/utils";

function initials(name: string) {
  const parts = name.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "•";
}

/**
 * Account entry. Hidden entirely when the auth endpoints don't exist (no dead controls);
 * "Sign in" when anonymous; a user menu (Account / Sign out) when authenticated.
 */
export function AccountMenu({ variant = "bar", onNavigate }: { variant?: "bar" | "stacked"; onNavigate?: () => void }) {
  const session = useSession();
  const signOut = useSignOut();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  // Close transient menu if the layout is hidden by Activity (see Next "Preserving UI state").
  useLayoutEffect(() => () => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (session.status === "unavailable") return null;
  if (session.status === "loading") {
    return variant === "bar" ? <span className="block h-8 w-16" aria-hidden /> : null;
  }

  if (session.status === "anonymous") {
    return (
      <Link
        href="/login"
        onNavigate={onNavigate}
        className={cn(
          "inline-flex items-center gap-2 font-display font-semibold tracking-wide uppercase transition-colors focus-visible:outline-2 focus-visible:outline-accent",
          variant === "bar"
            ? "h-8 border border-line-strong px-3 text-xs text-ink-1 hover:border-ink-3 hover:bg-surface-2"
            : "h-12 w-full justify-center border border-line-strong text-sm text-ink-1",
        )}
      >
        Sign in
      </Link>
    );
  }

  const { user } = session;
  const name = user.displayName || user.email;

  if (variant === "stacked") {
    return (
      <div className="flex flex-col gap-2">
        <p className="font-mono text-[11px] tracking-[0.15em] text-ink-3 uppercase">Signed in as {name}</p>
        <div className="flex gap-2">
          <Link
            href="/account"
            onNavigate={onNavigate}
            className="inline-flex h-12 flex-1 items-center justify-center gap-2 border border-line-strong font-display text-sm font-semibold uppercase"
          >
            <User className="h-4 w-4" aria-hidden /> Account
          </Link>
          <button
            type="button"
            onClick={() => signOut.mutate()}
            disabled={signOut.isPending}
            className="inline-flex h-12 flex-1 items-center justify-center gap-2 border border-line font-display text-sm font-semibold text-ink-2 uppercase disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" aria-hidden /> Sign out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((o) => !o)}
        className="flex h-8 items-center gap-2 border border-line pr-2.5 pl-0 text-xs text-ink-2 hover:border-line-strong hover:text-ink-1 focus-visible:outline-2 focus-visible:outline-accent"
      >
        <span className="flex h-full w-8 items-center justify-center bg-surface-3 font-display text-[11px] font-bold text-ink-1 italic">
          {initials(name)}
        </span>
        <span className="hidden max-w-[14ch] truncate xl:inline">{name}</span>
        <span className="sr-only">Open account menu</span>
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Account"
          className="absolute top-full right-0 z-50 mt-1 w-56 border border-line-strong bg-surface-1 py-1 shadow-[0_16px_40px_-12px_rgb(0_0_0/0.8)]"
        >
          <p className="truncate border-b border-line px-3 pt-1.5 pb-2 font-mono text-[11px] text-ink-3">{user.email}</p>
          <Link
            role="menuitem"
            href="/account"
            onNavigate={() => setOpen(false)}
            className="flex items-center gap-2.5 px-3 py-2 text-sm text-ink-2 hover:bg-surface-2 hover:text-ink-1 focus-visible:bg-surface-2 focus-visible:outline-none"
          >
            <User className="h-4 w-4" aria-hidden /> Account
          </Link>
          <button
            role="menuitem"
            type="button"
            disabled={signOut.isPending}
            onClick={() => {
              setOpen(false);
              signOut.mutate();
            }}
            className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-ink-2 hover:bg-surface-2 hover:text-ink-1 focus-visible:bg-surface-2 focus-visible:outline-none disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" aria-hidden /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}
