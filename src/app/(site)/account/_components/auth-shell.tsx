import type { ReactNode } from "react";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";
import { Skeleton } from "@/components/ui/primitives";
import { Cloud } from "@/components/decor/clouds";
import { RaceCar } from "@/components/decor/doodles";

/** Sky poster + sticker form card for the login/signup pages. */
export function AuthShell({ eyebrow, title, lede, children }: { eyebrow: string; title: string; lede: string; children: ReactNode }) {
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 md:grid-cols-[1fr_minmax(0,420px)] md:px-8 md:py-20">
      <div className="relative flex flex-col justify-end overflow-hidden rounded-[32px] border-[2.5px] border-line-strong bg-[linear-gradient(180deg,#9fdcff_0%,#d6f1ff_60%,#fff6e5_100%)] p-8 text-[#101421] shadow-[var(--shadow-sticker-lg)] md:p-10">
        <Cloud className="pointer-events-none absolute top-8 right-6 hidden w-32 md:block" />
        <RaceCar className="pointer-events-none absolute right-6 bottom-6 hidden w-40 md:block" />
        <p className="-rotate-2 font-script text-2xl font-bold normal-case tracking-normal text-accent">{eyebrow}</p>
        <h1 className="type-hero mt-2 text-[#101421] [text-shadow:-3px_3px_0_#fff]">{title}</h1>
        <p className="mt-4 mb-16 max-w-md text-sm font-medium text-[#3b4157] md:mb-24">{lede}</p>
      </div>
      <div className="sticker self-center p-6 md:p-8">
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
