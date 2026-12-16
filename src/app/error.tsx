"use client";

import Link from "next/link";
import { useEffect } from "react";

/**
 * Root error boundary (wraps the (site) layout + pages). Kept chrome-free on purpose: if the site layout
 * itself threw, re-rendering it here would throw again.
 */
export default function RootError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = error instanceof Error && "digest" in error ? String((error as Error & { digest?: string }).digest ?? "") : "";
  return (
    <main id="main" className="flex flex-1 items-center">
      <div className="page-container py-24">
        <Link href="/" className="font-display text-2xl font-black tracking-tight text-ink-1 uppercase">
          Apex
        </Link>
        <div className="mt-10 max-w-xl border-l-2 border-warn pl-6">
          <p className="type-eyebrow text-warn">Red flag</p>
          <h1 className="type-h1 mt-2 text-ink-1">Something went wrong</h1>
          <p className="type-body mt-3 text-ink-2">
            An unexpected error stopped this page from loading. It&apos;s been logged — try again, or head back to the paddock.
          </p>
          {digest && <p className="type-meta mt-3">Reference: {digest}</p>}
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => retry()}
              className="inline-flex h-10 items-center bg-accent px-4 font-display text-sm font-semibold tracking-wide text-accent-ink uppercase hover:bg-accent/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Try again
            </button>
            <Link href="/" className="inline-flex h-10 items-center rounded-full border-2 border-line-strong bg-white px-5 shadow-sticker-sm font-display text-sm tracking-wide text-ink-1 uppercase hover:bg-surface-2">
              Home
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
