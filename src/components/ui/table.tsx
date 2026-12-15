import type { CSSProperties, HTMLAttributes, ReactNode, TdHTMLAttributes, ThHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/**
 * DATA TABLE PRIMITIVES — timing-tower styling for results, standings, lap charts.
 * Server-safe. Compose: <Table><TableHead><Tr><Th/></Tr></TableHead><TableBody><Tr><Td/></Tr></TableBody></Table>
 * - Numbers: <Td numeric> (mono, tabular, right-aligned). Positions: <Td position>.
 * - Team colour: <TeamBarCell color="#3671C6" /> as the first cell (+ <Th bar /> in the header).
 * - Sticky header: <Table stickyHeader maxHeight="60vh"> (the wrapper becomes the scroll container).
 */
export function Table({
  caption,
  captionHidden = false,
  stickyHeader = false,
  maxHeight,
  dense = false,
  className,
  tableClassName,
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement> & {
  caption?: ReactNode;
  /** keep the caption for screen readers only */
  captionHidden?: boolean;
  stickyHeader?: boolean;
  maxHeight?: string;
  dense?: boolean;
  tableClassName?: string;
}) {
  return (
    <div
      className={cn(
        "relative w-full overflow-x-auto rounded-sm border border-line bg-surface-1",
        stickyHeader && "overflow-y-auto",
        className,
      )}
      style={maxHeight ? { maxHeight } : undefined}
      data-sticky={stickyHeader || undefined}
      data-dense={dense || undefined}
      // scrollable regions must be keyboard reachable
      tabIndex={stickyHeader || maxHeight ? 0 : undefined}
      role={stickyHeader || maxHeight ? "region" : undefined}
      aria-label={stickyHeader || maxHeight ? (typeof caption === "string" ? caption : "Data table") : undefined}
      {...rest}
    >
      <table className={cn("group/table w-full border-collapse text-left text-sm", tableClassName)}>
        {caption && (
          <caption className={cn("px-4 py-2 text-left type-meta caption-top", captionHidden && "sr-only")}>{caption}</caption>
        )}
        {children}
      </table>
    </div>
  );
}

export function TableHead({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <thead
      className={cn(
        "bg-surface-2",
        "[[data-sticky]_&]:sticky [[data-sticky]_&]:top-0 [[data-sticky]_&]:z-[1]",
        className,
      )}
    >
      {children}
    </thead>
  );
}

export function TableBody({ className, children }: { className?: string; children: ReactNode }) {
  return <tbody className={cn("[&>tr:last-child]:border-b-0", className)}>{children}</tbody>;
}

export function Tr({
  className,
  highlight = false,
  interactive = false,
  ...rest
}: HTMLAttributes<HTMLTableRowElement> & {
  /** e.g. the followed driver / fastest lap row */
  highlight?: boolean;
  interactive?: boolean;
}) {
  return (
    <tr
      className={cn(
        "border-b border-line transition-colors duration-[var(--dur-1)]",
        interactive && "hover:bg-surface-2",
        highlight && "bg-accent/[0.06] shadow-[inset_2px_0_0_0_var(--color-accent)]",
        className,
      )}
      aria-current={highlight ? "true" : undefined}
      {...rest}
    />
  );
}

type Align = "left" | "center" | "right";
const alignCls: Record<Align, string> = { left: "text-left", center: "text-center", right: "text-right" };

export function Th({
  className,
  numeric = false,
  align,
  bar = false,
  sort,
  scope = "col",
  children,
  ...rest
}: ThHTMLAttributes<HTMLTableCellElement> & {
  numeric?: boolean;
  align?: Align;
  /** header for a TeamBarCell column (renders an empty narrow header) */
  bar?: boolean;
  /** current sort direction for this column; renders aria-sort + glyph */
  sort?: "ascending" | "descending" | "none";
}) {
  if (bar) return <th aria-hidden className="w-[3px] p-0" />;
  return (
    <th
      scope={scope}
      aria-sort={sort}
      className={cn(
        "h-9 whitespace-nowrap px-3 font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-ink-3",
        "[[data-dense]_&]:h-8",
        alignCls[align ?? (numeric ? "right" : "left")],
        className,
      )}
      {...rest}
    >
      {children}
      {sort && sort !== "none" && (
        <span aria-hidden className="ml-1 text-ink-2">
          {sort === "ascending" ? "▲" : "▼"}
        </span>
      )}
    </th>
  );
}

export function Td({
  className,
  numeric = false,
  position = false,
  muted = false,
  align,
  ...rest
}: TdHTMLAttributes<HTMLTableCellElement> & {
  /** mono + tabular numerals, right-aligned */
  numeric?: boolean;
  /** race position cell: display face, bold, fixed width */
  position?: boolean;
  muted?: boolean;
  align?: Align;
}) {
  return (
    <td
      className={cn(
        "h-11 px-3 align-middle text-ink-1 [[data-dense]_&]:h-9",
        numeric && "type-data whitespace-nowrap",
        position && "w-12 font-display text-base font-bold italic tabular [font-variation-settings:'wdth'_75]",
        muted && "text-ink-2",
        alignCls[align ?? (numeric ? "right" : position ? "center" : "left")],
        className,
      )}
      {...rest}
    />
  );
}

/** Narrow team-colour bar cell — first column of a timing row. */
export function TeamBarCell({ color, label }: { color: string | null | undefined; label?: string }) {
  return (
    <td className="w-[3px] p-0" aria-hidden={label ? undefined : true}>
      <span
        className="block h-11 w-[3px] [[data-dense]_&]:h-9"
        style={{ backgroundColor: color ?? "var(--color-line-strong)" } as CSSProperties}
      />
      {label && <span className="sr-only">{label}</span>}
    </td>
  );
}
