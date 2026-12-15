"use client";

/**
 * Global championship scope (F1/F2/F3 multi-select), persisted to localStorage and mirrored into URLs as `?c=`.
 * The URL is the source of truth for page content; this store remembers the user's choice across visits and
 * lets nav links carry it. Sync logic lives in `src/components/layout/url-sync.tsx`.
 *
 * Consumers (any client component):
 *   const { scope, isAll, toggle, setScope } = useChampionshipScope();
 *   const href = useScopedHref("/drivers");   // "/drivers?c=F1" when scoped
 */
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { ChampionshipCode } from "@/contracts/common";
import { ALL_CHAMPIONSHIPS, isAllScope, normalizeScope, sameScope, withScope } from "@/lib/url-state/championship-scope";

interface ChampionshipStoreState {
  scope: ChampionshipCode[];
  /** true once localStorage has been read (store is created with skipHydration to keep SSR markup stable) */
  hydrated: boolean;
  /** last query string (without `c`) seen on each top-level section, e.g. { "/news": "drivers=a,b" } — session only */
  sectionQueries: Record<string, string>;
  setScope: (scope: readonly ChampionshipCode[]) => void;
  /** Toggle one championship. The last selected championship cannot be removed (scope is never empty). */
  toggle: (code: ChampionshipCode) => ChampionshipCode[];
  rememberSectionQuery: (section: string, query: string) => void;
}

export const useChampionshipStore = create<ChampionshipStoreState>()(
  persist(
    (set, get) => ({
      scope: [...ALL_CHAMPIONSHIPS],
      hydrated: false,
      sectionQueries: {},
      setScope: (scope) => {
        const next = normalizeScope(scope);
        if (!sameScope(next, get().scope)) set({ scope: next });
      },
      toggle: (code) => {
        const current = get().scope;
        const has = current.includes(code);
        if (has && current.length === 1) return current;
        const next = normalizeScope(has ? current.filter((c) => c !== code) : [...current, code]);
        set({ scope: next });
        return next;
      },
      rememberSectionQuery: (section, query) => {
        if (get().sectionQueries[section] === query) return;
        set((s) => ({ sectionQueries: { ...s.sectionQueries, [section]: query } }));
      },
    }),
    {
      name: "apex:championship-scope",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ scope: s.scope }),
      merge: (persisted, current) => {
        const p = persisted as { scope?: unknown } | undefined;
        return { ...current, scope: normalizeScope(Array.isArray(p?.scope) ? p.scope : current.scope) };
      },
      skipHydration: true,
      onRehydrateStorage: () => () => {
        useChampionshipStore.setState({ hydrated: true });
      },
    },
  ),
);

export function useChampionshipScope() {
  const scope = useChampionshipStore((s) => s.scope);
  const setScope = useChampionshipStore((s) => s.setScope);
  const toggle = useChampionshipStore((s) => s.toggle);
  return { scope, isAll: isAllScope(scope), setScope, toggle };
}

/** `href` with the current global scope applied as `?c=` (other params preserved). */
export function useScopedHref(href: string): string {
  const scope = useChampionshipStore((s) => s.scope);
  return withScope(href, scope);
}
