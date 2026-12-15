/**
 * APEX TYPE SYSTEM — self-hosted via next/font/google (no runtime requests to Google).
 *
 * Display  Saira (variable, wdth 50–125 + wght, roman + italic)
 *          Squared, technical letterforms that read like timing graphics; the width axis gives us
 *          condensed headlines and compact numerals from ONE family (see `stretch-*` utilities).
 * Sans     Inter Tight (variable wght) — highly legible body/UI face, slightly tighter than Inter
 *          so it sits comfortably next to a condensed display face in dense layouts.
 * Mono     JetBrains Mono (variable wght) — tabular, slashed zero, distinct 1/l/I for timing data.
 *
 * Usage (root layout, owned by Frontend):
 *   import { fontVariables } from "@/app/fonts";
 *   <html lang="en" className={fontVariables}>
 * The CSS variables below are consumed by the @theme in globals.css
 * (--font-display / --font-sans / --font-mono → `font-display`, `font-sans`, `font-mono`).
 */
import { Inter_Tight, JetBrains_Mono, Saira } from "next/font/google";

const display = Saira({
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
  axes: ["wdth"],
  variable: "--font-display-family",
  display: "swap",
});

const sans = Inter_Tight({
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
  variable: "--font-sans-family",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono-family",
  display: "swap",
  // timing screens rarely need the mono face above the fold
  preload: false,
});

/** className that defines --font-display-family, --font-sans-family and --font-mono-family. */
export const fontVariables: string = [display.variable, sans.variable, mono.variable].join(" ");

export const fonts = { display, sans, mono } as const;
