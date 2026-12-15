/** Root loading fallback — only shows while the site shell itself suspends (pages ship their own skeletons). */
export default function RootLoading() {
  return (
    <div className="flex flex-1 flex-col" aria-busy="true" aria-label="Loading">
      <div className="flex h-0.5 w-full" aria-hidden>
        <span className="flex-1 animate-pulse bg-f1" />
        <span className="flex-1 animate-pulse bg-f2 [animation-delay:150ms]" />
        <span className="flex-1 animate-pulse bg-f3 [animation-delay:300ms]" />
      </div>
      <div className="page-container flex h-14 items-center border-b border-line">
        <span className="font-display text-[26px] leading-none font-black tracking-[-0.04em] text-ink-1/30 uppercase italic">Apex</span>
      </div>
      <div className="page-container space-y-6 py-10">
        <div className="aspect-[16/7] w-full animate-pulse bg-surface-2" />
        <div className="grid gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-40 animate-pulse bg-surface-1" />
          ))}
        </div>
      </div>
    </div>
  );
}
