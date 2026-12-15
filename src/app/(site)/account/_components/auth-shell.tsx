import type { ReactNode } from "react";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { Skeleton } from "@/components/ui/primitives";

/** Sharp editorial frame for the login/signup pages. */
export function AuthShell({ eyebrow, title, lede, children }: { eyebrow: string; title: string; lede: string; children: ReactNode }) {
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 md:grid-cols-[1fr_minmax(0,420px)] md:px-8 md:py-20">
      <div className="flex flex-col justify-end border-l-2 border-accent pl-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-3">{eyebrow}</p>
        <h1 className="mt-2 font-display text-4xl font-bold uppercase italic leading-none tracking-tight text-ink-1 md:text-6xl">{title}</h1>
        <p className="mt-4 max-w-md text-sm text-ink-2">{lede}</p>
      </div>
      <div className="border-t border-line pt-8 md:border-t-0 md:border-l md:pl-10 md:pt-0">
        <Suspense fallback={null}>
          <RedirectIfSignedIn />
        </Suspense>
        <Suspense fallback={<FormSkeleton />}>{children}</Suspense>
      </div>
    </div>
  );
}

async function RedirectIfSignedIn() {
  const user = await getCurrentUser();
  if (user) redirect("/account");
  return null;
}

function FormSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-hidden>
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-12 w-full" />
    </div>
  );
}
