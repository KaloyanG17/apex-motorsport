"use client";

import { useEffect } from "react";
import { fontVariables } from "./fonts";
import "./globals.css";

/** Replaces the root layout when it fails. Must render its own <html>/<body>, styles and fonts. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <html lang="en" className={`${fontVariables} dark`}>
      <body className="flex min-h-dvh items-center bg-surface-0 text-ink-1 antialiased">
        <title>Something went wrong · Apex Motorsport</title>
        <main className="page-container py-24">
          <p className="font-display text-2xl font-black tracking-tight uppercase">Apex</p>
          <div className="mt-10 max-w-xl border-l-2 border-warn pl-6">
            <p className="type-eyebrow text-warn">Session suspended</p>
            <h1 className="type-h1 mt-2">We hit a critical error</h1>
            <p className="type-body mt-3 text-ink-2">The site couldn&apos;t load. Please try again in a moment.</p>
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => retry()}
                className="inline-flex h-10 items-center bg-accent px-4 font-display text-sm font-semibold tracking-wide text-accent-ink uppercase"
              >
                Try again
              </button>
              {/* Full reload on purpose: the app shell itself failed. */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a href="/" className="inline-flex h-10 items-center rounded-full border-2 border-line-strong bg-white px-5 shadow-sticker-sm font-display text-sm tracking-wide uppercase">
                Home
              </a>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
