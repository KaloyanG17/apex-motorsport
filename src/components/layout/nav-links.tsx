"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { useChampionshipStore } from "@/components/providers/championship-store";
import { withScope } from "@/lib/url-state/championship-scope";
import { cn } from "@/lib/utils";
import { NAV_SECTIONS, isActiveSection, type NavSection } from "./nav-config";
import { useLiveStatus } from "./use-live-status";

function useSectionHref() {
  const scope = useChampionshipStore((s) => s.scope);
  const queries = useChampionshipStore((s) => s.sectionQueries);
  return (section: NavSection) => {
    const remembered = section.rememberQuery ? queries[section.href] : undefined;
    const base = remembered ? `${section.href}?${remembered}` : section.href;
    return section.scoped ? withScope(base, scope) : base;
  };
}

type Variant = "bar" | "stacked";

function LinksList({
  pathname,
  variant,
  onNavigate,
}: {
  pathname: string | null;
  variant: Variant;
  onNavigate?: () => void;
}) {
  const hrefFor = useSectionHref();
  const live = useLiveStatus();
  return (
    <ul className={cn(variant === "bar" ? "flex items-center gap-0.5 xl:gap-1" : "flex flex-col")}>
      {NAV_SECTIONS.map((section, i) => {
        const active = pathname != null && isActiveSection(pathname, section.href);
        const isLive = section.href === "/live" && live?.mode === "LIVE";
        return (
          <li key={section.href} className={variant === "bar" ? "flex" : "border-b border-line"}>
            <Link
              href={hrefFor(section)}
              aria-current={active ? "page" : undefined}
              onNavigate={onNavigate}
              className={cn(
                "relative flex items-center gap-2 transition-colors duration-150 ease-apex",
                "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent",
                variant === "bar"
                  ? "h-10 rounded-full px-3 text-[13.5px] font-extrabold xl:px-3.5"
                  : "justify-between py-4 font-display text-3xl uppercase",
                variant === "bar" && !active && "text-ink-2 hover:bg-surface-2 hover:text-ink-1",
                variant === "bar" && active && "text-white",
                variant === "stacked" && (active ? "text-ink-1" : "text-ink-2 hover:text-ink-1"),
              )}
            >
              <span className="relative z-10 flex items-center gap-2">
                {variant === "stacked" && (
                  <span className="w-8 font-sans text-[12px] font-bold text-ink-3 tabular">{String(i + 1).padStart(2, "0")}</span>
                )}
                {variant === "bar" && section.short ? (
                  <>
                    <span className="hidden 2xl:inline">{section.label}</span>
                    <span className="2xl:hidden">{section.short}</span>
                  </>
                ) : (
                  section.label
                )}
                {isLive && (
                  <span className="relative flex h-1.5 w-1.5" aria-label="session live">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-live opacity-75" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-live" />
                  </span>
                )}
              </span>
              {active && variant === "bar" && (
                <motion.span
                  layoutId="nav-active-bar"
                  className="absolute inset-0 rounded-full border-2 border-[#101421] bg-[#101421]"
                  transition={{ type: "spring", stiffness: 520, damping: 42 }}
                  aria-hidden
                />
              )}
              {active && variant === "stacked" && <span className="size-4 rounded-full border-2 border-line-strong bg-accent" aria-hidden />}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Reads the pathname — must sit inside <Suspense>; use <NavLinksStatic> as the fallback. */
export function NavLinks({ variant = "bar", onNavigate }: { variant?: Variant; onNavigate?: () => void }) {
  const pathname = usePathname();
  return <LinksList pathname={pathname} variant={variant} onNavigate={onNavigate} />;
}

/** Same markup without active state — the prerendered fallback for <NavLinks>. */
export function NavLinksStatic({ variant = "bar", onNavigate }: { variant?: Variant; onNavigate?: () => void }) {
  return <LinksList pathname={null} variant={variant} onNavigate={onNavigate} />;
}
