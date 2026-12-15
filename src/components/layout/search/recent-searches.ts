"use client";

import { useCallback, useSyncExternalStore } from "react";

const KEY = "apex:recent-searches";
const MAX = 6;
const listeners = new Set<() => void>();
let cache: string[] | null = null;

function read(): string[] {
  if (cache) return cache;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    cache = Array.isArray(raw) ? raw.filter((s): s is string => typeof s === "string").slice(0, MAX) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(next: string[]) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage full / disabled — keep in memory */
  }
  listeners.forEach((l) => l());
}

const EMPTY: string[] = [];

export function useRecentSearches() {
  const items = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    read,
    () => EMPTY,
  );
  const add = useCallback((q: string) => {
    const term = q.trim().replace(/\s+/g, " ");
    if (term.length < 2) return;
    write([term, ...read().filter((s) => s.toLowerCase() !== term.toLowerCase())].slice(0, MAX));
  }, []);
  const remove = useCallback((q: string) => write(read().filter((s) => s !== q)), []);
  const clear = useCallback(() => write([]), []);
  return { items, add, remove, clear };
}
