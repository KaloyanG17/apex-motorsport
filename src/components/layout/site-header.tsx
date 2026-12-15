import { Suspense } from "react";
import { AccountMenu } from "./account-menu";
import { LiveIndicator } from "./live-indicator";
import { MobileMenu } from "./mobile-menu";
import { NavLinks, NavLinksStatic } from "./nav-links";
import { ScopeRule, ScopeSwitcher } from "./scope-switcher";
import { CommandPalette, SearchTrigger } from "./search/command-palette";
import { UrlSync } from "./url-sync";
import { Wordmark } from "./wordmark";

/**
 * Broadcast-style masthead. Server component shell; interactive islands are client components.
 * Anything reading URL data (pathname / search params) sits inside <Suspense> so the static shell prerenders.
 */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface-0/92 backdrop-blur-md supports-[backdrop-filter]:bg-surface-0/80">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-accent focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-accent-ink"
      >
        Skip to content
      </a>
      <ScopeRule />
      <div className="page-container flex h-14 items-stretch gap-4 xl:gap-6">
        <div className="flex items-center">
          <Wordmark />
        </div>
        <nav aria-label="Primary" className="hidden min-w-0 flex-1 items-stretch lg:flex">
          <Suspense fallback={<NavLinksStatic />}>
            <NavLinks />
          </Suspense>
        </nav>
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <div className="hidden lg:block">
            <SearchTrigger />
          </div>
          <SearchTrigger variant="icon" className="lg:hidden" />
          <div className="hidden lg:block">
            <AccountMenu />
          </div>
          <MobileMenu />
        </div>
      </div>
      <div className="border-t border-line/70">
        <div className="page-container flex h-9 items-center justify-between gap-4">
          <ScopeSwitcher />
          <LiveIndicator />
        </div>
      </div>
      <CommandPalette />
      <Suspense fallback={null}>
        <UrlSync />
      </Suspense>
    </header>
  );
}
