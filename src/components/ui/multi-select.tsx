"use client";

import { Check, ChevronDown, Search, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Avatar } from "./avatar";
import { Chip, ChipGroup } from "./chip";
import { Spinner } from "./spinner";

export interface SelectItem {
  value: string;
  label: string;
  sublabel?: string;
  /** headshot / logo. Pass `null` to show an initials avatar, omit for no avatar. */
  imageUrl?: string | null;
  /** team / championship colour */
  color?: string | null;
  /** group heading, e.g. "F1 · Drivers" / "2025 Races" */
  group?: string;
  disabled?: boolean;
  /** extra search terms (driver code, nationality, circuit name…) */
  keywords?: string[];
}

export interface ItemRenderState {
  selected: boolean;
  active: boolean;
}

interface BaseProps {
  items: SelectItem[];
  placeholder?: string;
  /** Accessible name — rendered as a visible label unless hideLabel */
  label: string;
  hideLabel?: boolean;
  /** Custom option body (checkbox + container are still provided) */
  renderItem?: (item: SelectItem, state: ItemRenderState) => ReactNode;
  emptyMessage?: string;
  /** show a spinner in the list (async search) */
  loading?: boolean;
  disabled?: boolean;
  /** called with the raw query — use for async/remote search; local filtering still applies unless filter={false} */
  onQueryChange?: (query: string) => void;
  /** set false when items are already filtered remotely */
  filter?: boolean;
  /** renders <input type="hidden" name={name}> per selected value (for GET forms) */
  name?: string;
  id?: string;
  className?: string;
  /** max options rendered at once (performance); a hint asks to refine the search */
  renderLimit?: number;
}

export interface MultiSelectProps extends BaseProps {
  value: string[];
  onChange: (value: string[]) => void;
  /** chips shown inside the field before collapsing into "+N" */
  maxChips?: number;
  maxSelected?: number;
}

export interface ComboboxProps extends BaseProps {
  value: string | null;
  onChange: (value: string | null) => void;
}

const fold = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

function filterItems(items: SelectItem[], query: string) {
  const tokens = fold(query).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return items;
  return items.filter((it) => {
    const hay = fold([it.label, it.sublabel, it.group, ...(it.keywords ?? [])].filter(Boolean).join(" "));
    return tokens.every((t) => hay.includes(t));
  });
}

/**
 * Searchable multi-select (ARIA 1.2 combobox + multiselectable listbox).
 * Keyboard: ↓/↑ move · Enter toggle · Esc close / clear query · Backspace (empty query) removes last
 * · Alt+↓ open. Selected values render as removable chips inside the field.
 * Generic: drivers, teams, races, sources … supply `items` and keep `value` in your URL state.
 */
export function MultiSelect(props: MultiSelectProps) {
  const { value, onChange, maxSelected, maxChips = 6, ...rest } = props;
  return (
    <SelectCore
      {...rest}
      mode="multiple"
      selected={value}
      maxChips={maxChips}
      onToggle={(v) => {
        if (value.includes(v)) onChange(value.filter((x) => x !== v));
        else if (maxSelected == null || value.length < maxSelected) onChange([...value, v]);
      }}
      onClear={() => onChange([])}
      onRemove={(v) => onChange(value.filter((x) => x !== v))}
      atLimit={maxSelected != null && value.length >= maxSelected}
    />
  );
}

/** Single-value searchable combobox — same look and keyboard model as MultiSelect. */
export function Combobox(props: ComboboxProps) {
  const { value, onChange, ...rest } = props;
  return (
    <SelectCore
      {...rest}
      mode="single"
      selected={value ? [value] : []}
      maxChips={1}
      onToggle={(v) => onChange(v === value ? null : v)}
      onClear={() => onChange(null)}
      onRemove={() => onChange(null)}
      atLimit={false}
    />
  );
}

function SelectCore({
  items,
  selected,
  onToggle,
  onClear,
  onRemove,
  mode,
  placeholder = "Search…",
  label,
  hideLabel = false,
  renderItem,
  emptyMessage = "No matches",
  loading = false,
  disabled = false,
  onQueryChange,
  filter = true,
  name,
  id,
  className,
  renderLimit = 200,
  maxChips,
  atLimit,
}: BaseProps & {
  mode: "multiple" | "single";
  selected: string[];
  onToggle: (v: string) => void;
  onClear: () => void;
  onRemove: (v: string) => void;
  maxChips: number;
  atLimit: boolean;
}) {
  const autoId = useId();
  const baseId = id ?? autoId;
  const inputId = `${baseId}-input`;
  const listId = `${baseId}-listbox`;
  const labelId = `${baseId}-label`;
  const statusId = `${baseId}-status`;
  const optId = (i: number) => `${baseId}-opt-${i}`;

  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeRaw, setActive] = useState(-1);

  const byValue = useMemo(() => new Map(items.map((it) => [it.value, it])), [items]);
  const matches = useMemo(() => (filter ? filterItems(items, query) : items), [items, query, filter]);
  const visible = useMemo(() => matches.slice(0, renderLimit), [matches, renderLimit]);
  const selectedSet = new Set(selected);

  // group while preserving first-appearance order
  const groups = useMemo(() => {
    const out: { name: string | undefined; entries: { item: SelectItem; index: number }[] }[] = [];
    visible.forEach((item, index) => {
      let g = out.find((x) => x.name === item.group);
      if (!g) out.push((g = { name: item.group, entries: [] }));
      g.entries.push({ item, index });
    });
    return out;
  }, [visible]);
  // flat order as rendered (grouped)
  const order = groups.flatMap((g) => g.entries.map((e) => e.index));

  const isEnabled = (i: number) => {
    const it = visible[i];
    return !!it && !it.disabled && (!atLimit || selectedSet.has(it.value));
  };
  const firstEnabled = () => order.find(isEnabled) ?? -1;
  // while typing, the first match is implicitly active so Enter selects it
  const active = activeRaw >= 0 && activeRaw < visible.length ? activeRaw : open && query ? firstEnabled() : -1;
  const move = (dir: 1 | -1) => {
    if (order.length === 0) return;
    const pos = order.indexOf(active);
    for (let step = 1; step <= order.length; step++) {
      const p = pos < 0 ? (dir === 1 ? step - 1 : order.length - step) : (pos + dir * step + order.length * 2) % order.length;
      if (isEnabled(order[p])) return setActive(order[p]);
    }
  };

  useEffect(() => {
    if (!open || active < 0) return;
    document.getElementById(optId(active))?.scrollIntoView({ block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- optId is derived from stable ids
  }, [active, open]);

  const openList = () => {
    if (disabled) return;
    setOpen(true);
    if (active < 0) setActive(firstEnabled());
  };
  const closeList = () => {
    setOpen(false);
    setActive(-1);
  };

  const choose = (i: number) => {
    const it = visible[i];
    if (!it || !isEnabled(i)) return;
    onToggle(it.value);
    if (mode === "single") {
      setQuery("");
      onQueryChange?.("");
      closeList();
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        if (!open || e.altKey) openList();
        else move(1);
        break;
      case "ArrowUp":
        e.preventDefault();
        if (!open) openList();
        else move(-1);
        break;
      case "Enter":
        if (open && active >= 0) {
          e.preventDefault();
          choose(active);
        }
        break;
      case "Escape":
        if (open) {
          e.preventDefault();
          e.stopPropagation();
          closeList();
        } else if (query) {
          e.preventDefault();
          setQuery("");
          onQueryChange?.("");
        }
        break;
      case "Backspace":
        if (!query && selected.length > 0) onRemove(selected[selected.length - 1]);
        break;
      case "Tab":
        closeList();
        break;
    }
  };

  const chips = selected.slice(0, maxChips);
  const overflow = selected.length - chips.length;
  const statusText = open
    ? loading
      ? "Loading results"
      : `${matches.length} ${matches.length === 1 ? "result" : "results"} available. ${selected.length} selected.`
    : "";

  return (
    <div
      ref={rootRef}
      className={cn("relative", className)}
      onBlur={(e) => {
        if (!rootRef.current?.contains(e.relatedTarget as Node | null)) closeList();
      }}
    >
      <label id={labelId} htmlFor={inputId} className={cn("mb-1.5 block font-mono text-[11px] uppercase tracking-[0.14em] text-ink-2", hideLabel && "sr-only")}>
        {label}
      </label>

      <div
        className={cn(
          "flex min-h-10 w-full flex-wrap items-center gap-1 rounded-[14px] border-2 border-line-strong bg-surface-1 py-1 pl-1.5 pr-1 transition-[box-shadow] duration-[var(--dur-1)] ease-apex",
          "has-[input:focus-visible]:shadow-[-3px_3px_0_0_var(--color-line-strong)]",
          open && "shadow-[-3px_3px_0_0_var(--color-line-strong)]",
          disabled && "pointer-events-none opacity-50",
        )}
        onMouseDown={(e) => {
          // clicking the field chrome focuses the input without stealing focus from chips
          if (e.target === e.currentTarget) {
            e.preventDefault();
            inputRef.current?.focus();
            openList();
          }
        }}
      >
        <Search aria-hidden className="ml-1 size-3.5 shrink-0 text-ink-3" />
        {chips.length > 0 && (
          <ChipGroup label={`Selected ${label}`} className="contents">
            {chips.map((v) => {
              const it = byValue.get(v);
              const text = it?.label ?? v;
              return (
                <Chip
                  key={v}
                  size="sm"
                  color={it?.color}
                  leading={
                    it && it.imageUrl !== undefined ? (
                      <Avatar name={text} src={it.imageUrl} color={it.color} size="xs" className="size-4 text-[7px] shadow-none" />
                    ) : undefined
                  }
                  onRemove={() => {
                    onRemove(v);
                    inputRef.current?.focus();
                  }}
                  removeLabel={`Remove ${text}`}
                  disabled={disabled}
                >
                  {text}
                </Chip>
              );
            })}
          </ChipGroup>
        )}
        {overflow > 0 && <span className="px-1 font-mono text-[11px] text-ink-2">+{overflow} more</span>}
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          role="combobox"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open && active >= 0 ? optId(active) : undefined}
          aria-describedby={statusId}
          disabled={disabled}
          value={query}
          placeholder={selected.length === 0 ? placeholder : mode === "single" ? "Change…" : "Add…"}
          onChange={(e) => {
            setQuery(e.target.value);
            onQueryChange?.(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onClick={openList}
          onKeyDown={onKeyDown}
          className="h-7 min-w-[6rem] flex-1 bg-transparent px-1 text-sm text-ink-1 outline-none focus-visible:outline-none"
        />
        {selected.length > 0 && (
          <button
            type="button"
            onClick={() => {
              onClear();
              inputRef.current?.focus();
            }}
            aria-label={`Clear all selected ${label}`}
            className="grid size-7 shrink-0 place-items-center rounded-full text-ink-3 hover:bg-sun-soft hover:text-ink-1"
          >
            <X aria-hidden className="size-3.5" />
          </button>
        )}
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            if (open) closeList();
            else {
              inputRef.current?.focus();
              openList();
            }
          }}
          className="grid size-7 shrink-0 place-items-center rounded-full text-ink-3 hover:bg-sun-soft hover:text-ink-1"
        >
          <ChevronDown aria-hidden className={cn("size-4 transition-transform duration-[var(--dur-2)] ease-apex", open && "rotate-180")} />
        </button>
      </div>

      <p id={statusId} className="sr-only" aria-live="polite">
        {statusText}
      </p>

      {name && selected.map((v) => <input key={v} type="hidden" name={name} value={v} />)}

      <div
        className={cn(
          "absolute inset-x-0 top-full z-[var(--z-popover)] mt-2 origin-top overflow-hidden rounded-[14px] border-2 border-line-strong bg-surface-1 shadow-[var(--shadow-sticker)]",
          "transition-[opacity,transform] duration-[var(--dur-2)] ease-apex",
          open ? "visible translate-y-0 opacity-100" : "invisible -translate-y-1 opacity-0",
        )}
      >
        <div
          id={listId}
          role="listbox"
          aria-labelledby={labelId}
          aria-multiselectable={mode === "multiple" || undefined}
          className="max-h-80 overflow-y-auto overscroll-contain py-1"
        >
          {loading && (
            <div className="flex items-center gap-2 px-3 py-3 text-sm text-ink-2" role="presentation">
              <Spinner size="sm" /> Searching…
            </div>
          )}
          {!loading && visible.length === 0 && (
            <div className="px-3 py-4 text-sm text-ink-2" role="presentation">
              {emptyMessage}
              {query && (
                <>
                  {" "}
                  for <span className="text-ink-1">“{query}”</span>
                </>
              )}
            </div>
          )}
          {groups.map((g, gi) => {
            const groupLabelId = `${baseId}-group-${gi}`;
            const opts = g.entries.map(({ item, index }) => {
              const isSel = selectedSet.has(item.value);
              const isActive = index === active;
              const enabled = isEnabled(index);
              return (
                <div
                  key={item.value}
                  id={optId(index)}
                  role="option"
                  aria-selected={isSel}
                  aria-disabled={!enabled || undefined}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseMove={() => enabled && active !== index && setActive(index)}
                  onClick={() => choose(index)}
                  className={cn(
                    "relative flex min-h-10 items-center gap-2.5 px-3 py-1.5 text-sm",
                    isActive && "bg-surface-3",
                    !enabled && "cursor-not-allowed opacity-40",
                  )}
                >
                  {isActive && <span aria-hidden className="absolute inset-y-0 left-0 w-0.5 bg-accent" />}
                  <span
                    aria-hidden
                    className={cn(
                      "grid size-4 shrink-0 place-items-center border",
                      mode === "single" && "rounded-full",
                      isSel ? "border-ink-1 bg-ink-1 text-surface-0" : "border-line-strong bg-surface-1",
                    )}
                  >
                    {isSel && <Check className="size-3" strokeWidth={3} />}
                  </span>
                  {renderItem ? (
                    renderItem(item, { selected: isSel, active: isActive })
                  ) : (
                    <DefaultItem item={item} />
                  )}
                </div>
              );
            });
            return g.name ? (
              <div key={g.name} role="group" aria-labelledby={groupLabelId} className="border-t-2 border-dashed border-line first:border-t-0">
                <div id={groupLabelId} role="presentation" className="px-3 pb-1 pt-2.5 type-eyebrow text-[10px]">
                  {g.name}
                </div>
                {opts}
              </div>
            ) : (
              <div key="__ungrouped" role="presentation">
                {opts}
              </div>
            );
          })}
          {matches.length > visible.length && (
            <div role="presentation" className="px-3 py-2 type-meta">
              Showing {visible.length} of {matches.length} — refine your search
            </div>
          )}
        </div>
        {mode === "multiple" && (
          <div className="flex items-center justify-between border-t border-line px-3 py-1.5">
            <span className="type-meta">
              <span className="tabular text-ink-2">{selected.length}</span> selected
              {atLimit && " · limit reached"}
            </span>
            {selected.length > 0 && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onClear();
                  inputRef.current?.focus();
                }}
                className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-2 hover:text-ink-1"
              >
                Clear
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function DefaultItem({ item }: { item: SelectItem }) {
  return (
    <>
      {item.imageUrl !== undefined ? (
        <Avatar name={item.label} src={item.imageUrl} color={item.color} size="xs" />
      ) : item.color ? (
        <span aria-hidden className="h-5 w-[3px] shrink-0" style={{ backgroundColor: item.color }} />
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-ink-1">{item.label}</span>
        {item.sublabel && <span className="block truncate text-xs text-ink-3">{item.sublabel}</span>}
      </span>
    </>
  );
}
