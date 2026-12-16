/**
 * Hand-drawn-style motorsport doodles (original inline SVG, no external assets).
 * Thick navy outlines + flat pop colours, to sit on paper or night-sky backgrounds.
 * Purely decorative: every doodle is aria-hidden.
 */
import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

const INK = "#101421";

type DoodleProps = { className?: string; style?: CSSProperties };

function Svg({ className, style, viewBox, children }: DoodleProps & { viewBox: string; children: React.ReactNode }) {
  return (
    <svg
      viewBox={viewBox}
      className={cn("pointer-events-none select-none", className)}
      style={style}
      aria-hidden
      focusable="false"
      fill="none"
      stroke={INK}
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export function CheckeredFlag(p: DoodleProps) {
  // 4×3 waving flag on a pole
  const cells = [];
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 4; c++)
      if ((r + c) % 2 === 0)
        cells.push(<rect key={`${r}-${c}`} x={18 + c * 11} y={10 + r * 11 + (c % 2) * 2} width={11} height={11} fill={INK} stroke="none" />);
  return (
    <Svg viewBox="0 0 72 84" {...p}>
      <path d="M14 8 Q36 2 62 10 L62 46 Q38 38 14 44 Z" fill="#fff" />
      <g clipPath="url(#flagclip)">{cells}</g>
      <clipPath id="flagclip">
        <path d="M14 8 Q36 2 62 10 L62 46 Q38 38 14 44 Z" />
      </clipPath>
      <path d="M14 8 Q36 2 62 10 L62 46 Q38 38 14 44 Z" />
      <path d="M12 6 L12 80" strokeWidth={4} />
      <circle cx="12" cy="5" r="3.5" fill="#fdc902" />
    </Svg>
  );
}

export function Tyre({ className, style, compound = "#e4372c" }: DoodleProps & { compound?: string }) {
  return (
    <Svg viewBox="0 0 80 80" className={className} style={style}>
      <circle cx="40" cy="40" r="34" fill="#1d2333" />
      <circle cx="40" cy="40" r="25" fill="none" stroke={compound} strokeWidth={5} />
      <circle cx="40" cy="40" r="15" fill="#c9cfdb" />
      <circle cx="40" cy="40" r="5" fill={INK} stroke="none" />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <line key={a} x1="40" y1="40" x2={40 + 13 * Math.cos((a * Math.PI) / 180)} y2={40 + 13 * Math.sin((a * Math.PI) / 180)} strokeWidth={2.5} />
      ))}
      <circle cx="40" cy="40" r="34" />
    </Svg>
  );
}

export function TrafficCone(p: DoodleProps) {
  return (
    <Svg viewBox="0 0 64 76" {...p}>
      <path d="M26 8 Q32 3 38 8 L52 62 L12 62 Z" fill="#ff7a2f" />
      <path d="M21 28 L43 28 L46 40 L18 40 Z" fill="#fff" />
      <rect x="4" y="60" width="56" height="10" rx="4" fill="#ff7a2f" />
    </Svg>
  );
}

export function Trophy(p: DoodleProps) {
  return (
    <Svg viewBox="0 0 72 84" {...p}>
      <path d="M20 10 H52 V30 Q52 50 36 52 Q20 50 20 30 Z" fill="#fdc902" />
      <path d="M20 16 Q6 16 8 28 Q10 38 22 38" />
      <path d="M52 16 Q66 16 64 28 Q62 38 50 38" />
      <path d="M32 52 H40 V64 H32 Z" fill="#fdc902" />
      <rect x="18" y="64" width="36" height="12" rx="3" fill="#e4372c" />
      <path d="M28 20 L30 30" stroke="#fff" strokeWidth={3} />
    </Svg>
  );
}

export function Stopwatch(p: DoodleProps) {
  return (
    <Svg viewBox="0 0 72 80" {...p}>
      <rect x="30" y="4" width="12" height="8" rx="2" fill="#e4372c" />
      <circle cx="36" cy="44" r="28" fill="#fff" />
      <circle cx="36" cy="44" r="21" fill="#9fdcff" strokeWidth={2} />
      <path d="M36 44 L36 28" strokeWidth={4} />
      <path d="M36 44 L47 50" strokeWidth={3} />
      <circle cx="36" cy="44" r="3" fill={INK} />
      <path d="M58 18 L63 13" strokeWidth={4} />
    </Svg>
  );
}

export function Star({ className, style, fill = "#fdc902" }: DoodleProps & { fill?: string }) {
  return (
    <Svg viewBox="0 0 48 48" className={className} style={style}>
      <path d="M24 4 L29 18 L44 18 L32 27 L37 42 L24 33 L11 42 L16 27 L4 18 L19 18 Z" fill={fill} />
    </Svg>
  );
}

export function Balloon({ className, style, fill = "#ff6a8a" }: DoodleProps & { fill?: string }) {
  return (
    <Svg viewBox="0 0 40 80" className={className} style={style}>
      <ellipse cx="20" cy="20" rx="15" ry="18" fill={fill} />
      <path d="M17 38 L23 38 L20 42 Z" fill={fill} />
      <path d="M20 42 Q14 52 20 60 Q26 68 20 78" strokeWidth={2} />
      <path d="M13 12 Q15 7 20 6" stroke="#fff" strokeWidth={3} />
    </Svg>
  );
}

/** Cartoon single-seater, side view, in team-ish colours. */
export function RaceCar({ className, style, body = "#e4372c", accent = "#fdc902", number = "1" }: DoodleProps & { body?: string; accent?: string; number?: string }) {
  return (
    <Svg viewBox="0 0 220 80" className={className} style={style}>
      {/* rear wing */}
      <path d="M14 14 H44 V22 H14 Z" fill={accent} />
      <path d="M26 22 V40" strokeWidth={4} />
      {/* body */}
      <path d="M18 40 Q20 30 52 30 L96 28 Q112 18 132 26 L176 36 Q206 40 212 50 L18 52 Z" fill={body} />
      {/* halo + helmet */}
      <path d="M104 28 Q116 12 134 24" strokeWidth={4} />
      <circle cx="118" cy="24" r="8" fill={accent} />
      {/* sidepod stripe + number */}
      <path d="M60 40 H150" stroke="#fff" strokeWidth={4} />
      <circle cx="82" cy="40" r="10" fill="#fff" />
      <text x="82" y="44.5" textAnchor="middle" fontFamily="system-ui" fontWeight="900" fontSize="12" fill={INK} stroke="none">
        {number}
      </text>
      {/* front wing */}
      <path d="M186 50 H216 V58 H186 Z" fill={accent} />
      {/* wheels */}
      <circle cx="52" cy="54" r="17" fill="#1d2333" />
      <circle cx="52" cy="54" r="7" fill="#c9cfdb" />
      <circle cx="170" cy="56" r="15" fill="#1d2333" />
      <circle cx="170" cy="56" r="6" fill="#c9cfdb" />
      {/* speed lines */}
      <path d="M-4 30 H8 M-10 44 H6 M-2 58 H10" strokeWidth={3} opacity={0.6} />
    </Svg>
  );
}

/** Wrapper that gently bobs a doodle (respects reduced motion via globals). */
export function Floaty({
  children,
  className,
  delay = 0,
  rot = 4,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  rot?: number;
}) {
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute animate-bob", className)}
      style={{ animationDelay: `${delay}s`, ["--bob-rot" as string]: `${rot}deg` } as CSSProperties}
    >
      {children}
    </div>
  );
}
