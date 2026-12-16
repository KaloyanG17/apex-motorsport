/**
 * APEX TYPE SYSTEM — "Paddock Pop" (playful illustrated-poster direction).
 * Self-hosted via next/font/google (no runtime requests to Google).
 *
 * Display  Tilt Warp     — chunky, rounded, friendly headings and card titles.
 * Poster   Luckiest Guy  — heavy comic-poster caps for hero headlines and big numerals only.
 * Script   Caveat        — hand-written accents ("lights out…", annotations). Sparingly.
 * Sans     Inter         — body copy and UI.
 * Mono     JetBrains Mono — tabular timing data (lap times, gaps).
 *
 * Root layout applies `fontVariables` on <html>; globals.css maps the CSS variables to
 * `font-display`, `font-poster`, `font-script`, `font-sans`, `font-mono`.
 */
import { Caveat, Inter, JetBrains_Mono, Luckiest_Guy, Tilt_Warp } from "next/font/google";

const display = Tilt_Warp({
  subsets: ["latin", "latin-ext"],
  weight: "400",
  variable: "--font-display-family",
  display: "swap",
});

const poster = Luckiest_Guy({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-poster-family",
  display: "swap",
});

const script = Caveat({
  subsets: ["latin", "latin-ext"],
  weight: ["600", "700"],
  variable: "--font-script-family",
  display: "swap",
});

const sans = Inter({
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
  variable: "--font-sans-family",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono-family",
  display: "swap",
  preload: false,
});

/** className defining --font-{display,poster,script,sans,mono}-family. */
export const fontVariables: string = [display.variable, poster.variable, script.variable, sans.variable, mono.variable].join(" ");

export const fonts = { display, poster, script, sans, mono } as const;
