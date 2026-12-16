"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, X } from "lucide-react";
import { Suspense, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AccountMenu } from "./account-menu";
import { NavLinks, NavLinksStatic } from "./nav-links";
import { useFocusTrap, useMounted, useScrollLock } from "./overlay-hooks";
import { ScopeSwitcher } from "./scope-switcher";
import { SearchTrigger, useSearchPalette } from "./search/command-palette";
import { Wordmark } from "./wordmark";

/** Full-screen mobile navigation (below lg). Modal dialog with focus trap, Escape to close, scroll lock. */
export function MobileMenu() {
  const [open, setOpen] = useState(false);
  const mounted = useMounted();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogId = useId();
  const paletteOpen = useSearchPalette((s) => s.open);

  useLayoutEffect(() => () => setOpen(false), []);

  // Opening search from inside the menu hands over to the palette.
  const [prevPaletteOpen, setPrevPaletteOpen] = useState(paletteOpen);
  if (prevPaletteOpen !== paletteOpen) {
    setPrevPaletteOpen(paletteOpen);
    if (paletteOpen && open) setOpen(false);
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label="Open menu"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        onClick={() => setOpen(true)}
        className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-line-strong bg-surface-1 text-ink-1 shadow-[var(--shadow-sticker-sm)] hover:bg-sun-soft focus-visible:outline-2 focus-visible:outline-accent lg:hidden"
      >
        <Menu className="h-5 w-5" aria-hidden />
      </button>
      {mounted &&
        createPortal(
          <AnimatePresence>{open && <MenuDialog key="menu" id={dialogId} onClose={() => setOpen(false)} />}</AnimatePresence>,
          document.body,
        )}
    </>
  );
}

function MenuDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, true);
  useScrollLock(true);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const mq = window.matchMedia("(min-width: 1024px)");
    const onMq = () => mq.matches && onClose();
    document.addEventListener("keydown", onKey);
    mq.addEventListener("change", onMq);
    return () => {
      document.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onMq);
    };
  }, [onClose]);

  return (
    <motion.div
      ref={ref}
      id={id}
      role="dialog"
      aria-modal="true"
      aria-label="Site menu"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
      className="fixed inset-0 z-[60] flex flex-col overflow-y-auto bg-surface-0 lg:hidden"
    >
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-line px-4">
        <Wordmark compact />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-line-strong bg-surface-1 text-ink-1 hover:bg-sun-soft focus-visible:outline-2 focus-visible:outline-accent"
        >
          <X className="h-5 w-5" aria-hidden />
        </button>
      </div>
      <motion.div
        initial={{ y: 12, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.24, delay: 0.04, ease: [0.2, 0.8, 0.2, 1] }}
        className="flex flex-1 flex-col gap-6 px-4 pt-5 pb-8"
      >
        <SearchTrigger variant="stacked" />
        <ScopeSwitcher size="lg" />
        <nav aria-label="Primary">
          <Suspense fallback={<NavLinksStatic variant="stacked" onNavigate={onClose} />}>
            <NavLinks variant="stacked" onNavigate={onClose} />
          </Suspense>
        </nav>
        <div className="mt-auto flex flex-col gap-4">
          <AccountMenu variant="stacked" onNavigate={onClose} />
          <Link
            href="/about/data-sources"
            onNavigate={onClose}
            className="font-mono text-[11px] tracking-[0.15em] text-ink-3 uppercase hover:text-ink-1"
          >
            Data sources &amp; licences
          </Link>
        </div>
      </motion.div>
    </motion.div>
  );
}
