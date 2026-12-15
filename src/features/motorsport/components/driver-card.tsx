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
      className="group relative flex flex-col overflow-hidden border border-line bg-surface-1 transition-colors duration-[var(--dur-1)] hover:border-line-strong hover:bg-surface-2"
      style={{ "--team": color } as CSSProperties}
    >
      <span aria-hidden className="h-[3px] w-full" style={{ backgroundColor: color }} />
      <div className="flex items-start justify-between gap-3 px-4 pt-4">
        <div className="min-w-0">
          <p className="type-eyebrow truncate">{driver.team?.name ?? "No team"}</p>
          <h3 className="mt-1 font-display text-xl font-bold uppercase italic leading-none stretch-condensed">
            <Link href={`/drivers/${driver.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none">
              <span className="block text-sm font-semibold not-italic text-ink-2 normal-case">{driver.firstName}</span>
              <span className="text-ink-1">{driver.lastName}</span>
            </Link>
          </h3>
        </div>
        <span className="type-number text-5xl leading-none" style={{ color }} aria-label={driver.carNumber != null ? `Car ${driver.carNumber}` : undefined}>
          {driver.carNumber ?? ""}
        </span>
      </div>
      <div className="mt-auto flex items-end justify-between gap-3 px-4 pb-4 pt-6">
        <div className="flex flex-wrap items-center gap-2">
          {driver.championship && <ChampionshipBadge code={driver.championship} />}
          {driver.code && <span className="font-mono text-xs text-ink-2">{driver.code}</span>}
          {driver.nationality && <span className="type-meta">{nationalityLabel(driver.nationality)}</span>}
          {driver.provenance.isFixture && <FixtureBadge />}
        </div>
        <Avatar name={name} src={driver.imageUrl} color={color} code={driver.code} size="xl" />
      </div>
    </article>
  );
}
