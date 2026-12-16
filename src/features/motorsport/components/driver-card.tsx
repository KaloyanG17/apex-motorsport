import Link from "next/link";
import type { CSSProperties } from "react";
import type { DriverSummary } from "@/contracts/motorsport";
import { Avatar, ChampionshipBadge, FixtureBadge } from "@/components/ui";
import { nationalityLabel } from "../lib/nationality";

export function DriverCard({ driver }: { driver: DriverSummary }) {
  const color = driver.team?.primaryColor ?? "#6B7482";
  const name = `${driver.firstName} ${driver.lastName}`;
  return (
    <article
      className="sticker sticker-hover group relative flex flex-col overflow-hidden"
      style={{ "--team": color } as CSSProperties}
    >
      <span aria-hidden className="h-3 w-full border-b-2 border-line-strong" style={{ backgroundColor: color }} />
      <div className="flex items-start justify-between gap-3 px-4 pt-4">
        <div className="min-w-0">
          <p className="type-eyebrow truncate">{driver.team?.name ?? "No team"}</p>
          <h3 className="mt-1 font-display text-[1.4rem] uppercase leading-none">
            <Link href={`/drivers/${driver.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none">
              <span className="block font-script text-xl font-bold normal-case text-ink-2">{driver.firstName}</span>
              <span className="text-ink-1 group-hover:text-accent">{driver.lastName}</span>
            </Link>
          </h3>
        </div>
        <span className="type-number text-5xl leading-none [-webkit-text-stroke:2px_var(--color-line-strong)] [paint-order:stroke_fill]" style={{ color }} aria-label={driver.carNumber != null ? `Car ${driver.carNumber}` : undefined}>
          {driver.carNumber ?? ""}
        </span>
      </div>
      <div className="mt-auto flex items-end justify-between gap-3 px-4 pb-4 pt-6">
        <div className="flex flex-wrap items-center gap-2">
          {driver.championship && <ChampionshipBadge code={driver.championship} />}
          {driver.code && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs font-extrabold text-ink-2">{driver.code}</span>}
          {driver.nationality && <span className="type-meta">{nationalityLabel(driver.nationality)}</span>}
          {driver.provenance.isFixture && <FixtureBadge />}
        </div>
        <Avatar name={name} src={driver.imageUrl} color={color} code={driver.code} size="xl" />
      </div>
    </article>
  );
}
