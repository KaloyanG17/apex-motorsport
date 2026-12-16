"use client";

import { Box, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { AUTHENTICITY_LABEL } from "../lib/livery";

/** Always-visible authenticity label. `official` only when an OFFICIAL asset with a model is actually rendered. */
export function AuthenticityLabel({ official, credit, className }: { official: boolean; credit?: string | null; className?: string }) {
  return (
    <p
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 border px-2 py-1 font-mono text-[10px] uppercase tracking-wider backdrop-blur-sm",
        official ? "border-ok/40 bg-ok/10 text-ok" : "border-warn/40 bg-surface-0/70 text-warn",
        className,
      )}
    >
      {official ? <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden /> : <Box className="h-3 w-3 shrink-0" aria-hidden />}
      <span className="truncate">{official ? `Official asset${credit ? ` · ${credit}` : ""}` : AUTHENTICITY_LABEL}</span>
    </p>
  );
}

export function LoadingOverlay({ visible, progress, label = "Preparing studio" }: { visible: boolean; progress?: number | null; label?: string }) {
  return (
    <div
      aria-hidden={!visible}
      className={cn(
        "pointer-events-none absolute inset-0 z-30 grid place-items-center bg-surface-0 transition-opacity duration-500 ease-apex",
        visible ? "opacity-100" : "opacity-0",
      )}
    >
      <div className="flex w-48 flex-col items-center gap-3" role={visible ? "status" : undefined}>
        <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-ink-3">{label}</p>
        <div className="relative h-px w-full overflow-hidden bg-line">
          {progress != null ? (
            <div className="absolute inset-y-0 left-0 bg-accent transition-[width] duration-200" style={{ width: `${Math.round(progress)}%` }} />
          ) : (
            <div className="absolute inset-y-0 left-0 w-1/3 bg-accent motion-safe:animate-[apex-load_1.1s_ease-in-out_infinite]" />
          )}
        </div>
        {progress != null && <p className="font-mono text-[11px] tabular text-ink-2">{Math.round(progress)}%</p>}
      </div>
      <style>{`@keyframes apex-load{0%{transform:translateX(-100%)}100%{transform:translateX(300%)}}`}</style>
    </div>
  );
}

/** Static card when WebGL is unavailable. */
export function WebGLFallback({ title = "3D view unavailable", children, className }: { title?: string; children?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex h-full min-h-[18rem] w-full flex-col justify-end rounded-[14px] border-2 border-line-strong bg-surface-1 shadow-sticker-sm p-6", className)} role="note">
      <div
        aria-hidden
        className="mb-auto h-24 w-full opacity-60"
        style={{
          backgroundImage:
            "repeating-linear-gradient(135deg, var(--color-line) 0 1px, transparent 1px 14px), linear-gradient(90deg, transparent, var(--color-surface-2))",
        }}
      />
      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-3">WebGL not available</p>
      <p className="mt-1 font-display text-xl font-bold uppercase text-ink-1">{title}</p>
      <p className="mt-2 max-w-prose text-sm text-ink-2">
        Your browser or device can&apos;t create a WebGL context, so the interactive 3D view is disabled. Try a recent
        desktop browser with hardware acceleration enabled.
      </p>
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

/** Skeleton shown by next/dynamic while three.js loads. */
export function StudioSkeleton({ className, label = "Loading 3D experience" }: { className?: string; label?: string }) {
  return (
    <div className={cn("relative grid aspect-[16/10] w-full place-items-center overflow-hidden rounded-[14px] border-2 border-line-strong bg-surface-1 shadow-sticker-sm", className)} role="status">
      <div aria-hidden className="absolute inset-0 animate-pulse bg-[radial-gradient(ellipse_at_center,var(--color-surface-2),transparent_70%)]" />
      <p className="relative font-mono text-[10px] uppercase tracking-[0.25em] text-ink-3">{label}</p>
    </div>
  );
}
