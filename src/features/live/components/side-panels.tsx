import type { RaceControlMessage, WeatherSnapshot } from "@/contracts/live";
import { EmptyState } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { formatUtc } from "../lib/format";

const FLAG_TONE: Record<string, string> = {
  GREEN: "bg-ok",
  CLEAR: "bg-ok",
  YELLOW: "bg-warn",
  "DOUBLE YELLOW": "bg-warn",
  RED: "bg-live",
  BLUE: "bg-tyre-wet",
  CHEQUERED: "bg-ink-1",
  "BLACK AND WHITE": "bg-ink-2",
};

export function RaceControlFeed({ messages }: { messages: RaceControlMessage[] }) {
  return (
    <section aria-labelledby="rc-title" className="rounded-[14px] border-2 border-line-strong bg-surface-1 shadow-sticker-sm">
      <h2 id="rc-title" className="rounded-t-[12px] border-b-2 border-line-strong bg-salmon px-3 py-2 font-display text-lg uppercase leading-none text-[#101421]">
        Race control
      </h2>
      {messages.length === 0 ? (
        <div className="p-3">
          <EmptyState title="No messages" description="Race control has not published any messages for this session." />
        </div>
      ) : (
        <ol className="max-h-[420px] overflow-y-auto">
          {messages.map((m, idx) => (
            <li key={`${m.at}-${idx}`} className="flex gap-3 border-b-2 border-dashed border-line px-3 py-2 last:border-b-0">
              <span className={cn("mt-1 h-3 w-1 shrink-0", (m.flag && FLAG_TONE[m.flag]) || "bg-line-strong")} aria-hidden />
              <div className="min-w-0">
                <p className="font-mono text-[10px] uppercase tracking-wider text-ink-3">
                  {formatUtc(m.at, false)}
                  {m.lap != null && ` · Lap ${m.lap}`} · {m.category}
                  {m.flag && ` · ${m.flag}`}
                </p>
                <p className="text-[13px] leading-snug text-ink-1">{m.message}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function Stat({ label, value, unit }: { label: string; value: number | string | null; unit?: string }) {
  return (
    <div>
      <dt className="font-mono text-[10px] uppercase tracking-wider text-ink-3">{label}</dt>
      <dd className="font-display text-2xl font-bold tabular text-ink-1">
        {value ?? "—"}
        {value != null && unit && <span className="ml-0.5 font-mono text-xs font-normal text-ink-3">{unit}</span>}
      </dd>
    </div>
  );
}

export function WeatherPanel({ weather }: { weather: WeatherSnapshot | null }) {
  return (
    <section aria-labelledby="wx-title" className="rounded-[14px] border-2 border-line-strong bg-surface-1 shadow-sticker-sm">
      <h2 id="wx-title" className="rounded-t-[12px] border-b-2 border-line-strong bg-sky px-3 py-2 font-display text-lg uppercase leading-none text-[#101421]">
        Weather
      </h2>
      {weather ? (
        <div className="p-3">
          <dl className="grid grid-cols-2 gap-3">
            <Stat label="Air" value={weather.airTempC != null ? weather.airTempC.toFixed(1) : null} unit="°C" />
            <Stat label="Track" value={weather.trackTempC != null ? weather.trackTempC.toFixed(1) : null} unit="°C" />
            <Stat label="Humidity" value={weather.humidity != null ? Math.round(weather.humidity) : null} unit="%" />
            <Stat label="Wind" value={weather.windSpeedMs != null ? weather.windSpeedMs.toFixed(1) : null} unit="m/s" />
          </dl>
          <p className="mt-3 font-mono text-[11px] text-ink-2">
            Rain: {weather.rainfall == null ? "unknown" : weather.rainfall ? "yes" : "no"}
            <span className="text-ink-3"> · as of {formatUtc(weather.at, false)}</span>
          </p>
        </div>
      ) : (
        <p className="p-3 text-sm text-ink-2">No weather data for this session.</p>
      )}
    </section>
  );
}
