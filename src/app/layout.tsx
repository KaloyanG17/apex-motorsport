import type { Metadata, Viewport } from "next";
import { AppProviders } from "@/components/providers/app-providers";
import { fontVariables } from "./fonts";
import "./globals.css";

const SITE_NAME = "Apex Motorsport";
const DESCRIPTION =
  "Motorsport intelligence for Formula 1, Formula 2 and Formula 3 — curated news from leading publishers, results, standings, live timing and 3D, with every data point sourced.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: { default: `${SITE_NAME} — F1, F2 & F3 news, data and 3D`, template: `%s · ${SITE_NAME}` },
  description: DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: ["Formula 1", "F1", "Formula 2", "F2", "Formula 3", "F3", "motorsport news", "standings", "telemetry"],
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: `${SITE_NAME} — F1, F2 & F3 news, data and 3D`,
    description: DESCRIPTION,
    locale: "en_GB",
  },
  twitter: { card: "summary_large_image", title: SITE_NAME, description: DESCRIPTION },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#07080a",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fontVariables} dark`}>
      <body className="flex min-h-dvh flex-col bg-surface-0 text-ink-1 antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
