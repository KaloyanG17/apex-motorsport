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
 * Masthead: paper bar with sticker logo, pill nav, always-visible search, then a slim series/live strip.
 * Server component shell; interactive islands are client components.
 * Anything reading URL data (pathname / search params) sits inside <Suspense> so the static shell prerenders.
 */
export function SiteHeader() {
  return (
    <header className="glass sticky top-0 z-40 border-b-[2.5px] border-line-strong">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white"
      >
        Skip to content
      </a>
      <div className="page-container flex h-[68px] items-center gap-3 xl:gap-5">
        <Wordmark />
        <nav aria-label="Primary" className="hidden min-w-0 flex-1 items-center justify-center lg:flex">
          <Suspense fallback={<NavLinksStatic />}>
            <NavLinks />
          </Suspense>
        </nav>
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <div className="hidden md:block lg:hidden xl:block">
            <SearchTrigger />
          </div>
          <SearchTrigger variant="icon" className="md:hidden lg:flex xl:hidden" />
          <div className="hidden lg:block">
            <AccountMenu />
          </div>
          <MobileMenu />
        </div>
      </div>
      <div className="border-t-2 border-line">
        <div className="page-container flex h-10 items-center justify-between gap-4">
          <ScopeSwitcher />
          <LiveIndicator />
        </div>
      </div>
      <ScopeRule />
      <CommandPalette />
      <Suspense fallback={null}>
        <UrlSync />
      </Suspense>
    </header>
  );
}
