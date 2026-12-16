import Link from "next/link";
import { Cloud } from "@/components/decor/clouds";
import { Balloon, CheckeredFlag, Floaty, RaceCar, Star, Stopwatch, Trophy, Tyre } from "@/components/decor/doodles";
import { HeroSearch } from "@/components/search/hero-search";

const QUICK = [
  { href: "/news", label: "Latest news", tone: "bg-sun" },
  { href: "/drivers", label: "Drivers", tone: "bg-sky" },
  { href: "/races", label: "Calendar", tone: "bg-grass" },
  { href: "/experience", label: "3D garage", tone: "bg-lilac" },
] as const;

/**
 * Playful poster hero: big headline, the main search box, quick links and floating motorsport doodles.
 * Static (no data) so it prerenders into the shell instantly.
 */
export function HomeBanner() {
  return (
    <section aria-labelledby="home-hero" className="relative isolate overflow-hidden rounded-[36px] border-[2.5px] border-line-strong bg-[linear-gradient(180deg,#9fdcff_0%,#cdeeff_55%,#fff6e5_100%)] px-5 pt-12 pb-14 shadow-[var(--shadow-sticker-lg)] md:px-12 md:pt-16 md:pb-20">
      {/* drifting clouds */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <Cloud className="absolute top-6 left-[4%] hidden w-44 opacity-90 md:block" />
        <Cloud className="absolute top-24 right-[6%] hidden w-40 md:block" />
        <Cloud className="absolute bottom-24 left-[52%] hidden w-32 opacity-80 xl:block" />
      </div>

      <Floaty className="top-8 right-[22%] hidden w-10 md:block" rot={-6}>
        <Balloon fill="#ff6a8a" />
      </Floaty>
      <Floaty className="top-14 right-[17%] hidden w-9 md:block" delay={0.8} rot={5}>
        <Balloon fill="#fdc902" />
      </Floaty>
      <Floaty className="top-[42%] right-[5%] hidden w-20 lg:block" delay={0.4} rot={8}>
        <Trophy className="w-full" />
      </Floaty>
      <Floaty className="bottom-20 right-[26%] hidden w-16 lg:block" delay={1.4} rot={-10}>
        <Tyre />
      </Floaty>
      <Floaty className="top-10 left-[46%] hidden w-8 xl:block" delay={2} rot={12}>
        <Star />
      </Floaty>
      <Floaty className="top-6 right-[34%] hidden w-12 xl:block" delay={1} rot={-4}>
        <Stopwatch className="w-full" />
      </Floaty>
      <Floaty className="top-[30%] right-[14%] hidden w-16 xl:block" delay={0.2} rot={4}>
        <CheckeredFlag className="w-full" />
      </Floaty>

      <div className="relative max-w-3xl">
        <p className="mb-2 -rotate-2 font-script text-2xl font-bold text-accent md:text-3xl">your paddock pass to F1 · F2 · F3</p>
        <h2 id="home-hero" className="type-hero text-[#101421] [text-shadow:-3px_3px_0_#fff]">
          Lights out.
          <br />
          <span className="text-accent [text-shadow:-3px_3px_0_#101421]">Find anything.</span>
        </h2>
        <p className="mt-4 max-w-xl text-base font-medium text-[#3b4157] md:text-lg">
          Headlines from leading publishers plus results, standings and session data for every driver, team and race — all searchable in one go.
        </p>
        <HeroSearch className="mt-7 max-w-2xl" />
        <nav aria-label="Jump to" className="mt-6 flex flex-wrap gap-3">
          {QUICK.map((q) => (
            <Link
              key={q.href}
              href={q.href}
              className={`${q.tone} inline-flex h-10 items-center rounded-full border-2 border-[#101421] px-4 text-sm font-extrabold text-[#101421] shadow-[-3px_3px_0_0_#101421] transition-[transform,box-shadow] duration-200 ease-[var(--ease-bounce)] hover:-translate-y-0.5 hover:translate-x-0.5 hover:shadow-[-5px_5px_0_0_#101421]`}
            >
              {q.label} →
            </Link>
          ))}
        </nav>
      </div>

      <RaceCar
        className="absolute right-[-30px] bottom-3 hidden w-[300px] md:block lg:right-6 lg:w-[380px]"
        body="#e4372c"
        accent="#fdc902"
        number="1"
      />
    </section>
  );
}
