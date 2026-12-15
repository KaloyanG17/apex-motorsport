"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { useChampionshipStore } from "@/components/providers/championship-store";
import { isAllScope, parseScope, SCOPE_PARAM, withScope } from "@/lib/url-state/championship-scope";
import { sectionFor } from "./nav-config";

/**
 * Keeps the persisted championship scope and the URL's `?c=` in agreement. Renders nothing.
 * Rules:
 *  - URL has `c`                          → store adopts it (URL wins; shared links are honoured).
 *  - no `c`, first load or new pathname   → if the stored scope isn't "all", add `c` via router.replace.
 *  - no `c`, same pathname as before      → the page itself cleared it (e.g. news filter "all") → store = all.
 * Also remembers each section's own query (filters) so the nav can restore them.
 * Must be rendered inside <Suspense> (reads search params).
 */
export function UrlSync() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const hydrated = useChampionshipStore((s) => s.hydrated);
  const prevPath = useRef<string | null>(null);

  const c = searchParams.get(SCOPE_PARAM);
  const query = searchParams.toString();

  useEffect(() => {
    if (!hydrated) return;
    const { scope, setScope } = useChampionshipStore.getState();
    const samePath = prevPath.current === pathname;
    prevPath.current = pathname;

    if (c != null) {
      setScope(parseScope(c));
    } else if (samePath) {
      setScope(parseScope(null));
    } else if (!isAllScope(scope)) {
      const href = withScope(`${pathname}${query ? `?${query}` : ""}${window.location.hash}`, scope);
      router.replace(href, { scroll: false });
    }
  }, [hydrated, pathname, c, query, router]);

  useEffect(() => {
    const section = sectionFor(pathname);
    if (!section?.rememberQuery) return;
    const params = new URLSearchParams(query);
    params.delete(SCOPE_PARAM);
    useChampionshipStore.getState().rememberSectionQuery(section.href, params.toString());
  }, [pathname, query]);

  return null;
}
