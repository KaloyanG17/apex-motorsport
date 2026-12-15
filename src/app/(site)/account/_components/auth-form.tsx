"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { apiFetch, fieldErrors, safeNext, type FieldErrors } from "./api";
import { Field, FormError } from "./field";

type Mode = "login" | "signup";

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<FieldErrors>({});

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    const form = new FormData(e.currentTarget);
    const body: Record<string, string> = {
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
    };
    if (mode === "signup") body.displayName = String(form.get("displayName") ?? "");

    setPending(true);
    setError(null);
    setFields({});
    const res = await apiFetch<{ user: { id: string } }>(`/api/auth/${mode}`, { method: "POST", body: JSON.stringify(body) });
    if (res.ok) {
      router.replace(next);
      router.refresh();
      return; // keep the pending state while navigating
    }
    setPending(false);
    const fe = fieldErrors(res.error);
    setFields(fe);
    setError(Object.keys(fe).length ? "Check the highlighted fields." : res.error.message);
  }

  const isSignup = mode === "signup";
  const otherHref = `${isSignup ? "/login" : "/signup"}${next !== "/account" ? `?next=${encodeURIComponent(next)}` : ""}`;

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5" aria-busy={pending}>
      <FormError message={error} />
      {isSignup && (
        <Field
          id="displayName"
          name="displayName"
          label="Display name (optional)"
          autoComplete="nickname"
          maxLength={60}
          error={fields.displayName}
          disabled={pending}
        />
      )}
      <Field id="email" name="email" type="email" label="Email" autoComplete="email" required maxLength={254} error={fields.email} disabled={pending} />
      <Field
        id="password"
        name="password"
        type="password"
        label="Password"
        autoComplete={isSignup ? "new-password" : "current-password"}
        required
        minLength={isSignup ? 8 : undefined}
        hint={isSignup ? "At least 8 characters." : undefined}
        error={fields.password}
        disabled={pending}
      />
      <Button type="submit" variant="primary" size="lg" disabled={pending} className="mt-1 w-full">
        {pending ? (isSignup ? "Creating account…" : "Signing in…") : isSignup ? "Create account" : "Sign in"}
      </Button>
      <p className="text-sm text-ink-2">
        {isSignup ? "Already have an account? " : "New to Apex? "}
        <Link href={otherHref} className="text-ink-1 underline underline-offset-4 hover:text-accent">
          {isSignup ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </form>
  );
}
