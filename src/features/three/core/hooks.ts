"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from "react";

// ───────── media queries ─────────

function subscribeMedia(query: string) {
  return (cb: () => void) => {
    if (typeof window === "undefined" || !window.matchMedia) return () => {};
    const mql = window.matchMedia(query);
    mql.addEventListener("change", cb);
    return () => mql.removeEventListener("change", cb);
  };
}

function useMediaQuery(query: string, serverValue = false): boolean {
  const subscribe = useMemo(() => subscribeMedia(query), [query]);
  return useSyncExternalStore(
    subscribe,
    () => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(query).matches : serverValue),
    () => serverValue,
  );
}

export function useReducedMotion(): boolean {
  return useMediaQuery("(prefers-reduced-motion: reduce)");
}

/** Small / touch-first screens get reduced geometry and DPR. */
export function useIsCompact(): boolean {
  return useMediaQuery("(max-width: 767px), (pointer: coarse)");
}

// ───────── WebGL detection ─────────

let webglCache: boolean | null = null;

function detectWebGL(): boolean {
  if (webglCache !== null) return webglCache;
  try {
    const canvas = document.createElement("canvas");
    const gl = (canvas.getContext("webgl2") || canvas.getContext("webgl")) as WebGLRenderingContext | null;
    webglCache = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webglCache = false;
  }
  return webglCache;
}

const noopSubscribe = () => () => {};

/** null during SSR / before hydration, then true/false. */
export function useWebGLAvailable(): boolean | null {
  return useSyncExternalStore<boolean | null>(noopSubscribe, detectWebGL, () => null);
}

// ───────── visibility ─────────

/** True while the element intersects the viewport (with margin). Used to pause rendering offscreen. */
export function useInView<T extends Element>(ref: RefObject<T | null>, rootMargin = "120px"): boolean {
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) setInView(e.isIntersecting);
    }, { rootMargin });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, rootMargin]);
  return inView;
}

/** Also pause when the tab is hidden. */
export function usePageVisible(): boolean {
  return useSyncExternalStore(
    (cb) => {
      document.addEventListener("visibilitychange", cb);
      return () => document.removeEventListener("visibilitychange", cb);
    },
    () => document.visibilityState !== "hidden",
    () => true,
  );
}

// ───────── disposal ─────────

interface Disposable {
  dispose: () => void;
}

/**
 * Memoise a three.js resource (geometry/material/texture) and dispose it when deps change or on unmount.
 * Disposed resources are re-uploaded transparently by three if reused (StrictMode double effects).
 */
export function useDisposable<T extends Disposable | Disposable[]>(factory: () => T, deps: ReadonlyArray<unknown>): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const value = useMemo(factory, deps);
  useEffect(() => {
    return () => {
      if (Array.isArray(value)) value.forEach((v) => v.dispose());
      else value.dispose();
    };
  }, [value]);
  return value;
}

/** Stable id for DOM relationships (aria-controls etc.). */
export function useStableRef<T>(value: T) {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  }, [value]);
  return ref;
}
