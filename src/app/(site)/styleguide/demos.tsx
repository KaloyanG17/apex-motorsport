"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { Info } from "lucide-react";
import {
  Avatar,
  Button,
  Chip,
  ChipGroup,
  Combobox,
  CountdownTimer,
  Dialog,
  Field,
  Input,
  Kbd,
  MultiSelect,
  SegmentedControl,
  Sheet,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Tooltip,
} from "@/components/ui";
import { sampleDrivers, sampleRaces } from "./sample-data";

function DemoLabel({ children }: { children: React.ReactNode }) {
  return <p className="type-eyebrow mb-3">{children}</p>;
}

export function ButtonLoadingDemo() {
  const [loading, setLoading] = useState(false);
  return (
    <Button
      variant="primary"
      loading={loading}
      onClick={() => {
        setLoading(true);
        setTimeout(() => setLoading(false), 1600);
      }}
    >
      Save feed
    </Button>
  );
}

export function FilterDemo() {
  const [drivers, setDrivers] = useState<string[]>(["lena-hartmann", "kai-okafor"]);
  const [mode, setMode] = useState<"ANY" | "ALL">("ANY");
  const [race, setRace] = useState<string | null>(null);
  const [slow, setSlow] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const label = (v: string) => sampleDrivers.find((d) => d.value === v);

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="flex flex-col gap-4">
        <DemoLabel>MultiSelect · grouped · avatars + colour bars · disabled option</DemoLabel>
        <MultiSelect
          label="Drivers"
          items={sampleDrivers}
          value={drivers}
          onChange={setDrivers}
          placeholder="Search drivers, codes, nationality…"
          name="drivers"
        />
        <div className="flex flex-wrap items-center gap-3">
          <SegmentedControl
            label="Driver match mode"
            value={mode}
            onChange={setMode}
            size="sm"
            options={[
              { value: "ANY", label: "Any", description: "Articles mentioning any selected driver" },
              { value: "ALL", label: "All", description: "Articles mentioning every selected driver" },
            ]}
          />
          <span className="type-meta">
            Matching <span className="text-ink-1">{mode}</span> of {drivers.length} drivers
          </span>
        </div>
        <div>
          <DemoLabel>Active filter chips (remove = aria-labelled button)</DemoLabel>
          {drivers.length === 0 ? (
            <p className="type-meta">No filters — remove all chips to see this empty state.</p>
          ) : (
            <ChipGroup label="Active filters">
              {drivers.map((v) => {
                const d = label(v);
                return (
                  <Chip key={v} color={d?.color} onRemove={() => setDrivers(drivers.filter((x) => x !== v))}>
                    {d?.label ?? v}
                  </Chip>
                );
              })}
            </ChipGroup>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-6">
        <div>
          <DemoLabel>Combobox · single select</DemoLabel>
          <Combobox label="Race" items={sampleRaces} value={race} onChange={setRace} placeholder="Search races…" />
        </div>
        <div>
          <DemoLabel>Loading (async search) · disabled</DemoLabel>
          <div className="grid gap-4 sm:grid-cols-2">
            <MultiSelect
              label="Remote search"
              items={loading ? [] : sampleDrivers.slice(0, 3)}
              value={slow}
              onChange={setSlow}
              loading={loading}
              filter
              onQueryChange={(q) => {
                if (!q) return;
                setLoading(true);
                setTimeout(() => setLoading(false), 700);
              }}
              placeholder="Type to search…"
            />
            <MultiSelect label="Disabled" items={sampleDrivers} value={["mateo-ruiz"]} onChange={() => {}} disabled />
          </div>
        </div>
      </div>
    </div>
  );
}

export function TabsDemo() {
  const [controlled, setControlled] = useState("drivers");
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div>
        <DemoLabel>Uncontrolled · counts · disabled tab</DemoLabel>
        <Tabs defaultValue="overview">
          <TabList label="Race weekend sections">
            <Tab value="overview">Overview</Tab>
            <Tab value="results" count={20}>
              Results
            </Tab>
            <Tab value="telemetry">Telemetry</Tab>
            <Tab value="media" disabled>
              Media
            </Tab>
          </TabList>
          <TabPanel value="overview">
            <p className="text-sm text-ink-2">Overview panel. Use ←/→, Home and End to move between tabs.</p>
          </TabPanel>
          <TabPanel value="results">
            <p className="text-sm text-ink-2">Results panel.</p>
          </TabPanel>
          <TabPanel value="telemetry">
            <p className="text-sm text-ink-2">Telemetry panel.</p>
          </TabPanel>
        </Tabs>
      </div>
      <div>
        <DemoLabel>Controlled (sync to URL in real pages) · small</DemoLabel>
        <Tabs value={controlled} onValueChange={setControlled}>
          <TabList label="Standings type" size="sm">
            <Tab value="drivers">Drivers</Tab>
            <Tab value="teams">Teams</Tab>
          </TabList>
          <TabPanel value="drivers">
            <p className="text-sm text-ink-2">
              value = <code className="font-mono text-ink-1">{controlled}</code>
            </p>
          </TabPanel>
          <TabPanel value="teams">
            <p className="text-sm text-ink-2">
              value = <code className="font-mono text-ink-1">{controlled}</code>
            </p>
          </TabPanel>
        </Tabs>
      </div>
    </div>
  );
}

export function OverlayDemo() {
  const [dialog, setDialog] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [bottom, setBottom] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button onClick={() => setDialog(true)}>Open dialog</Button>
      <Button onClick={() => setSheet(true)}>Open sheet (right)</Button>
      <Button variant="outline" onClick={() => setBottom(true)}>
        Open sheet (bottom)
      </Button>
      <span className="type-meta">
        Esc closes · <Kbd>Tab</Kbd> is trapped · focus returns to the trigger
      </span>

      <Dialog
        open={dialog}
        onOpenChange={setDialog}
        title="Save this feed"
        description="Saved feeds keep your driver, team and race filters."
        initialFocusRef={nameRef}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDialog(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => setDialog(false)}>
              Save
            </Button>
          </>
        }
      >
        <Field id="feed-name" label="Feed name" hint="Shown in your account menu.">
          <Input id="feed-name" ref={nameRef} placeholder="e.g. Title fight" aria-describedby="feed-name-desc" />
        </Field>
      </Dialog>

      <Sheet open={sheet} onOpenChange={setSheet} title="Filters" description="Refine the news feed.">
        <div className="flex flex-col gap-4">
          <MultiSelect label="Drivers" items={sampleDrivers} value={[]} onChange={() => {}} />
          <p className="text-sm text-ink-2">Sheets are used for mobile filters and timing detail panels.</p>
        </div>
      </Sheet>

      <Sheet open={bottom} onOpenChange={setBottom} side="bottom" title="Driver detail">
        <div className="flex items-center gap-3">
          <Avatar name="Lena Hartmann" code="HAR" color="#3671c6" size="lg" />
          <p className="text-sm text-ink-2">Bottom sheets suit quick details on touch devices.</p>
        </div>
      </Sheet>
    </div>
  );
}

export function TooltipDemo() {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Tooltip content="Overall fastest lap of the session">
        <button type="button" className="inline-flex items-center gap-1.5 text-sm text-ink-2 hover:text-ink-1">
          <span className="size-2 bg-timing-best" aria-hidden /> Purple sector
        </button>
      </Tooltip>
      <Tooltip content="Data via OpenF1 — unofficial, not affiliated with F1" side="right">
        <Button size="icon" variant="ghost" aria-label="About this data">
          <Info aria-hidden />
        </Button>
      </Tooltip>
    </div>
  );
}

const noopSubscribe = () => () => {};

export function CountdownDemo() {
  // targets computed once on mount so the demo keeps ticking
  const [targets] = useState(() => ({
    soon: Date.now() + (2 * 86400 + 5 * 3600 + 42 * 60) * 1000,
    short: Date.now() + 8 * 1000,
  }));
  const [done, setDone] = useState(false);
  // The targets depend on the clock, so render the timers only after hydration (server and client would disagree).
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  if (!hydrated) return <div className="h-24" aria-hidden />;
  return (
    <div className="flex flex-wrap items-end gap-8">
      <CountdownTimer target={targets.soon} label="Lights out in" />
      <div className="flex flex-col gap-2">
        <CountdownTimer target={targets.short} label="Quali starts" variant="inline" completeLabel="Qualifying underway" onComplete={() => setDone(true)} />
        <span className="type-meta">onComplete fired: {done ? "yes" : "no"}</span>
      </div>
    </div>
  );
}
