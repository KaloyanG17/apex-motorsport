"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { CHAMPIONSHIPS, type ChampionshipCode } from "@/contracts/common";
import { Button } from "@/components/ui/button";
import { ChampionshipBadge } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { apiFetch } from "./api";
import { FormError } from "./field";
import type { PreferencesView } from "./types";

const NOTIFY: { key: "notifyBreakingNews" | "notifySessionStart" | "notifyFollowedNews"; label: string }[] = [
  { key: "notifyBreakingNews", label: "Breaking news" },
  { key: "notifySessionStart", label: "Session start" },
  { key: "notifyFollowedNews", label: "News about drivers & teams I follow" },
];

const boxClass =
  "h-4 w-4 shrink-0 appearance-none border border-line-strong bg-surface-2 checked:border-accent checked:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export function PreferencesForm({ initial }: { initial: PreferencesView }) {
  const router = useRouter();
  const [prefs, setPrefs] = useState(initial);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const dirty =
    prefs.championships.slice().sort().join() !== initial.championships.slice().sort().join() ||
    NOTIFY.some(({ key }) => prefs[key] !== initial[key]);

  function toggleChamp(code: ChampionshipCode) {
    setSavedAt(null);
    setPrefs((p) => ({
      ...p,
      championships: p.championships.includes(code) ? p.championships.filter((c) => c !== code) : [...p.championships, code],
    }));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const res = await apiFetch<PreferencesView>("/api/me/preferences", {
      method: "PUT",
      body: JSON.stringify({
        championships: prefs.championships,
        notifyBreakingNews: prefs.notifyBreakingNews,
        notifySessionStart: prefs.notifySessionStart,
        notifyFollowedNews: prefs.notifyFollowedNews,
      }),
    });
    setPending(false);
    if (!res.ok) {
      setError(res.error.message);
      return;
    }
    setPrefs(res.data);
    setSavedAt(res.data.updatedAt);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-8" aria-busy={pending}>
      <FormError message={error} />
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 font-display text-lg uppercase text-ink-1">Championships</legend>
        <p className="-mt-1 text-xs text-ink-3">Your default scope. Leave all unchecked to see everything.</p>
        <div className="flex flex-wrap gap-2">
          {CHAMPIONSHIPS.map((code) => {
            const on = prefs.championships.includes(code);
            return (
              <label
                key={code}
                className={cn(
                  "flex cursor-pointer items-center gap-3 border px-3 py-2 transition-colors duration-150 ease-apex",
                  on ? "border-ink-2 bg-surface-3" : "border-line bg-surface-1 hover:border-line-strong",
                )}
              >
                <input type="checkbox" className={boxClass} checked={on} onChange={() => toggleChamp(code)} disabled={pending} />
                <ChampionshipBadge code={code} />
                <span className="text-sm text-ink-1">Formula {code.slice(1)}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 font-display text-lg uppercase text-ink-1">Notifications</legend>
        <p className="-mt-1 text-xs text-ink-3">Saved to your account. Notification delivery is not switched on yet — nothing will be sent until it is.</p>
        <div className="divide-y-2 divide-dashed divide-line rounded-[22px] border-[2.5px] border-line-strong bg-surface-1 px-4 shadow-sticker">
          {NOTIFY.map(({ key, label }) => (
            <label key={key} className="flex cursor-pointer items-center gap-3 py-3 text-sm text-ink-1">
              <input
                type="checkbox"
                className={boxClass}
                checked={prefs[key]}
                disabled={pending}
                onChange={(e) => {
                  setSavedAt(null);
                  setPrefs((p) => ({ ...p, [key]: e.target.checked }));
                }}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex items-center gap-4">
        <Button type="submit" variant="primary" disabled={pending || !dirty}>
          {pending ? "Saving…" : "Save preferences"}
        </Button>
        <p className="font-mono text-[11px] text-ink-3" aria-live="polite">
          {savedAt ? "Saved." : dirty ? "Unsaved changes" : ""}
        </p>
      </div>
    </form>
  );
}
