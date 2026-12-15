/**
 * IANA time zone per circuit slug (Jolpica circuitId with "-"), used to show session times in
 * track-local time next to UTC. Static geographic reference data (hand-maintained).
 */
export const CIRCUIT_TIMEZONES: Record<string, string> = {
  "albert-park": "Australia/Melbourne",
  shanghai: "Asia/Shanghai",
  suzuka: "Asia/Tokyo",
  bahrain: "Asia/Bahrain",
  jeddah: "Asia/Riyadh",
  miami: "America/New_York",
  imola: "Europe/Rome",
  monaco: "Europe/Monaco",
  catalunya: "Europe/Madrid",
  madring: "Europe/Madrid",
  villeneuve: "America/Toronto",
  "red-bull-ring": "Europe/Vienna",
  silverstone: "Europe/London",
  spa: "Europe/Brussels",
  hungaroring: "Europe/Budapest",
  zandvoort: "Europe/Amsterdam",
  monza: "Europe/Rome",
  baku: "Asia/Baku",
  "marina-bay": "Asia/Singapore",
  americas: "America/Chicago",
  rodriguez: "America/Mexico_City",
  interlagos: "America/Sao_Paulo",
  vegas: "America/Los_Angeles",
  losail: "Asia/Qatar",
  "yas-marina": "Asia/Dubai",
  sepang: "Asia/Kuala_Lumpur",
  portimao: "Europe/Lisbon",
  "paul-ricard": "Europe/Paris",
  hockenheimring: "Europe/Berlin",
  nurburgring: "Europe/Berlin",
  sochi: "Europe/Moscow",
  istanbul: "Europe/Istanbul",
  mugello: "Europe/Rome",
};

export function circuitTimeZone(circuitSlug: string): string | null {
  return CIRCUIT_TIMEZONES[circuitSlug] ?? null;
}
