import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ExperienceHeader, PageFrame } from "./_components/shell";

export const metadata: Metadata = {
  title: "3D Experience",
  description: "Interactive 3D helmets, cars, circuit layouts and telemetry replays.",
};

const EXPERIENCES = [
  {
    href: "/experience/helmets",
    index: "01",
    title: "Helmet studio",
    body: "Orbit a racing helmet in any driver's team colours, explore its visor, aero spoiler, intakes and HANS anchors, and compare two side by side.",
    note: "Representative designs",
  },
  {
    href: "/experience/cars",
    index: "02",
    title: "Car studio",
    body: "A modern open-wheel single-seater with F1, F2 and F3 proportions. Toggle DRS, inspect the halo, floor and wings, and compare liveries.",
    note: "Representative models",
  },
  {
    href: "/experience/circuits",
    index: "03",
    title: "Circuit explorer",
    body: "Fly over circuit layouts derived from real car position data, with sectors, turn markers, DRS zones and the start/finish line.",
    note: "OpenF1 location-derived",
  },
  {
    href: "/experience/telemetry",
    index: "04",
    title: "Telemetry replay",
    body: "Replay a real lap: the car's position on track, speed, throttle, brake, gear and RPM, with scrubbable traces.",
    note: "OpenF1 car data",
  },
];

export default function ExperiencePage() {
  return (
    <PageFrame>
      <ExperienceHeader
        back={false}
        eyebrow="Apex · 3D"
        title="The 3D Experience"
        intro={
          <>
            Interactive, real-time 3D built in the browser. Helmets and cars are <strong className="text-ink-1">procedural representative models</strong> painted
            in team colours — not official team or driver assets. Circuit and telemetry views use real position and car data where available.
          </>
        }
      />
      <ul className="grid gap-px border border-line bg-line sm:grid-cols-2">
        {EXPERIENCES.map((e) => (
          <li key={e.href} className="bg-surface-0">
            <Link
              href={e.href}
              className="group relative flex h-full min-h-56 flex-col justify-between gap-6 overflow-hidden p-6 transition-colors duration-200 ease-apex hover:bg-surface-1 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent md:p-8"
            >
              <span
                aria-hidden
                className="pointer-events-none absolute -right-6 -bottom-10 font-display text-[9rem] leading-none font-black italic text-surface-2 transition-colors duration-300 group-hover:text-surface-3"
              >
                {e.index}
              </span>
              <div className="relative flex items-start justify-between gap-4">
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-3">{e.note}</p>
                <ArrowUpRight className="h-5 w-5 text-ink-3 transition-transform duration-200 ease-apex group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent" aria-hidden />
              </div>
              <div className="relative">
                <h2 className="font-display text-2xl font-bold uppercase italic text-ink-1 md:text-3xl">{e.title}</h2>
                <p className="mt-2 max-w-md text-sm text-ink-2">{e.body}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-4 font-mono text-[11px] text-ink-3">
        Needs a WebGL-capable browser. 3D views pause when off screen and respect reduced-motion settings.
      </p>
    </PageFrame>
  );
}
