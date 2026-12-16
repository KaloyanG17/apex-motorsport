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
          "inline-flex items-center gap-2 rounded-full border-2 border-[#101421] bg-accent font-extrabold text-white shadow-[-3px_3px_0_0_#101421] transition-[transform,box-shadow] duration-200 ease-[var(--ease-bounce)] hover:-translate-y-0.5 hover:translate-x-0.5 hover:shadow-[-5px_5px_0_0_#101421] focus-visible:outline-3 focus-visible:outline-accent",
          variant === "bar" ? "h-10 px-4 text-[13px]" : "h-12 w-full justify-center text-sm",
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
        <p className="font-script text-lg font-bold text-ink-2">Signed in as {name}</p>
        <div className="flex gap-2">
          <Link
            href="/account"
            onNavigate={onNavigate}
            className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full border-2 border-line-strong bg-surface-1 text-sm font-extrabold shadow-[-3px_3px_0_0_var(--color-line-strong)]"
          >
            <User className="h-4 w-4" aria-hidden /> Account
          </Link>
          <button
            type="button"
            onClick={() => signOut.mutate()}
            disabled={signOut.isPending}
            className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full border-2 border-line text-sm font-bold text-ink-2 disabled:opacity-50"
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
        className="flex h-10 items-center gap-2 rounded-full border-2 border-line-strong bg-surface-1 pr-3 pl-1 text-xs font-bold text-ink-2 shadow-[-2px_2px_0_0_var(--color-line-strong)] hover:text-ink-1 focus-visible:outline-3 focus-visible:outline-accent"
      >
        <span className="flex size-7 items-center justify-center rounded-full border-2 border-line-strong bg-sun font-display text-[12px] text-[#101421]">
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
          className="sticker absolute top-full right-0 z-50 mt-2 w-60 overflow-hidden py-1"
        >
          <p className="truncate border-b-2 border-line px-3 pt-1.5 pb-2 text-[12px] font-semibold text-ink-3">{user.email}</p>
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
