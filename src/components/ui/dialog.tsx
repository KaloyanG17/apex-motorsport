"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, useId, useRef, useSyncExternalStore, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

const FOCUSABLE =
  'a[href],area[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),iframe,[tabindex]:not([tabindex="-1"]),[contenteditable="true"]';

const noopSubscribe = () => () => {};
function useIsClient() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

let scrollLocks = 0;
function lockScroll() {
  if (scrollLocks++ > 0) return;
  const sbw = window.innerWidth - document.documentElement.clientWidth;
  document.body.dataset.apexScrollLock = "";
  document.body.style.overflow = "hidden";
  if (sbw > 0) document.body.style.paddingRight = `${sbw}px`;
}
function unlockScroll() {
  if (--scrollLocks > 0) return;
  delete document.body.dataset.apexScrollLock;
  document.body.style.overflow = "";
  document.body.style.paddingRight = "";
}

interface OverlayProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Accessible title (always rendered; visually hidden with hideTitle) */
  title: ReactNode;
  description?: ReactNode;
  hideTitle?: boolean;
  children?: ReactNode;
  /** sticky action row (buttons) */
  footer?: ReactNode;
  /** element to focus on open; defaults to first focusable in the body, then the panel */
  initialFocusRef?: RefObject<HTMLElement | null>;
  /** close when clicking the backdrop (default true) */
  dismissible?: boolean;
  closeLabel?: string;
  className?: string;
}

function useOverlayBehaviour(
  open: boolean,
  panelRef: RefObject<HTMLDivElement | null>,
  initialFocusRef: RefObject<HTMLElement | null> | undefined,
) {
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    lockScroll();
    const raf = requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const target =
        initialFocusRef?.current ??
        panel.querySelector<HTMLElement>("[data-autofocus]") ??
        panel.querySelector<HTMLElement>(`[data-overlay-body] :is(${FOCUSABLE})`) ??
        panel;
      target.focus({ preventScroll: true });
    });
    return () => {
      cancelAnimationFrame(raf);
      unlockScroll();
      if (previous && document.contains(previous)) previous.focus({ preventScroll: true });
    };
  }, [open, panelRef, initialFocusRef]);
}

function trapKeys(e: KeyboardEvent<HTMLDivElement>, onClose: () => void) {
  if (e.key === "Escape") {
    e.stopPropagation();
    onClose();
    return;
  }
  if (e.key !== "Tab") return;
  const nodes = Array.from(e.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (n) => n.offsetParent !== null || n === document.activeElement,
  );
  if (nodes.length === 0) {
    e.preventDefault();
    return;
  }
  const first = nodes[0];
  const last = nodes[nodes.length - 1];
  const active = document.activeElement;
  if (e.shiftKey && (active === first || active === e.currentTarget)) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && active === last) {
    e.preventDefault();
    first.focus();
  }
}

function Overlay({
  variant,
  side = "right",
  size = "md",
  open,
  onOpenChange,
  title,
  description,
  hideTitle,
  children,
  footer,
  initialFocusRef,
  dismissible = true,
  closeLabel = "Close",
  className,
}: OverlayProps & { variant: "dialog" | "sheet"; side?: "left" | "right" | "bottom"; size?: "sm" | "md" | "lg" }) {
  const isClient = useIsClient();
  const reduce = useReducedMotion();
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descId = useId();
  useOverlayBehaviour(open, panelRef, initialFocusRef);
  const close = () => onOpenChange(false);

  if (!isClient) return null;

  const ease = [0.2, 0.8, 0.2, 1] as const;
  const snap = [0.32, 0.72, 0, 1] as const;
  const panelMotion =
    variant === "dialog"
      ? {
          initial: reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.985 },
          animate: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.22, ease } },
          exit: reduce ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.99, transition: { duration: 0.15, ease } },
        }
      : {
          initial: reduce
            ? { opacity: 0 }
            : side === "bottom"
              ? { y: "100%" }
              : { x: side === "right" ? "100%" : "-100%" },
          animate: { opacity: 1, x: 0, y: 0, transition: { duration: 0.32, ease: snap } },
          exit: reduce
            ? { opacity: 0 }
            : {
                ...(side === "bottom" ? { y: "100%" } : { x: side === "right" ? "100%" : "-100%" }),
                transition: { duration: 0.22, ease: snap },
              },
        };

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[var(--z-overlay)]" key="overlay">
          <motion.div
            aria-hidden
            className="absolute inset-0 bg-scrim backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.2 } }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            onClick={dismissible ? close : undefined}
          />
          <div
            className={cn(
              "pointer-events-none absolute inset-0 flex",
              variant === "dialog" && "items-end justify-center p-0 sm:items-center sm:p-6",
              variant === "sheet" && side === "right" && "justify-end",
              variant === "sheet" && side === "left" && "justify-start",
              variant === "sheet" && side === "bottom" && "items-end",
            )}
          >
            <motion.div
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              aria-describedby={description ? descId : undefined}
              tabIndex={-1}
              onKeyDown={(e) => trapKeys(e, close)}
              {...panelMotion}
              className={cn(
                "pointer-events-auto relative flex max-h-full flex-col bg-surface-1 text-ink-1 shadow-overlay outline-none",
                variant === "dialog" && [
                  "w-full rounded-t-lg border-t border-line-strong sm:rounded-sm sm:border-0",
                  "max-h-[90dvh] sm:max-h-[85dvh]",
                  size === "sm" && "sm:max-w-sm",
                  size === "md" && "sm:max-w-lg",
                  size === "lg" && "sm:max-w-3xl",
                ],
                variant === "sheet" && [
                  side !== "bottom" && "h-full w-[min(92vw,26rem)]",
                  side === "right" && "border-l border-line-strong",
                  side === "left" && "border-r border-line-strong",
                  side === "bottom" && "max-h-[88dvh] w-full rounded-t-lg border-t border-line-strong",
                  size === "lg" && side !== "bottom" && "w-[min(96vw,40rem)]",
                ],
                className,
              )}
            >
              <span aria-hidden className="absolute inset-x-0 top-0 h-0.5 bg-accent" />
              <header className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-5 pb-3 pt-4">
                <div className={cn("min-w-0", hideTitle && "sr-only")}>
                  <h2
                    id={titleId}
                    className="font-display text-xl font-extrabold uppercase italic leading-tight [font-variation-settings:'wdth'_80]"
                  >
                    {title}
                  </h2>
                  {description && (
                    <p id={descId} className="mt-1 text-sm text-ink-2">
                      {description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={close}
                  aria-label={closeLabel}
                  className="-mr-2 -mt-1 grid size-9 shrink-0 place-items-center rounded-sm text-ink-3 transition-colors hover:bg-surface-3 hover:text-ink-1"
                >
                  <X aria-hidden className="size-4" />
                </button>
              </header>
              <div data-overlay-body className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
                {children}
              </div>
              {footer && (
                <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line bg-surface-1 px-5 py-3">
                  {footer}
                </footer>
              )}
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/**
 * Modal dialog: portal to <body>, focus trap, Escape + backdrop to close, scroll lock, focus restore.
 * Controlled only: <Dialog open={open} onOpenChange={setOpen} title="…">…</Dialog>.
 * On small screens it docks to the bottom edge.
 */
export function Dialog(props: OverlayProps & { size?: "sm" | "md" | "lg" }) {
  return <Overlay variant="dialog" {...props} />;
}

/** Edge-anchored panel (filters on mobile, timing details). Same behaviour as Dialog. */
export function Sheet(props: OverlayProps & { side?: "left" | "right" | "bottom"; size?: "md" | "lg" }) {
  return <Overlay variant="sheet" {...props} />;
}
