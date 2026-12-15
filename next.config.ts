import type { NextConfig } from "next";

/**
 * Remote image hosts allowed through next/image optimisation. Anything else (arbitrary RSS publisher images)
 * renders via plain <img referrerPolicy="no-referrer"> per ARCHITECTURE §5.
 * LEAD: extend this list as publisher CDNs are confirmed (keep protocol https + no wildcard paths where possible).
 */
const IMAGE_HOSTS = [
  "media.formula1.com", // F1 driver/team imagery
  "www.formula1.com",
  "cdn-1.motorsport.com", // Motorsport.com / Autosport
  "cdn-2.motorsport.com",
  "cdn-3.motorsport.com",
  "cdn-4.motorsport.com",
  "cdn-5.motorsport.com",
  "cdn-6.motorsport.com",
  "cdn-7.motorsport.com",
  "cdn-8.motorsport.com",
  "cdn-9.motorsport.com",
  "www.the-race.com", // The Race
  "www.racefans.net", // RaceFans
  "www.planetf1.com", // PlanetF1
  "www.fia.com", // FIA
  "www.fiaformula2.com",
  "www.fiaformula3.com",
  "ichef.bbci.co.uk", // BBC Sport
  "www.crash.net", // Crash.net
  "d3cm515ijfiu6w.cloudfront.net", // PlanetF1 CDN
  "storage.ghost.io", // The Race (Ghost)
  "sportsbase.io", // GPFans
  "formulascout.com", // Formula Scout
];

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  // Minimal CSP: only frame-ancestors (clickjacking). A full script/style CSP needs nonces — see guides/content-security-policy.
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    remotePatterns: IMAGE_HOSTS.map((hostname) => ({ protocol: "https" as const, hostname, port: "", search: "" })),
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
