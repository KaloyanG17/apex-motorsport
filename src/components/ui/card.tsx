import type { CSSProperties, ElementType, HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Card — sharp, hairline-bordered container. Not a "rounded dashboard card":
 * radius-sm, 1px line, no shadow. Use `interactive` when the whole card is a link target
 * (put the <a> inside CardTitle and use `after:absolute after:inset-0` — see DESIGN.md).
 * `accent` paints a 2px team/championship colour bar on the top (or left) edge.
 */
export function Card({
  as: Tag = "div",
  interactive = false,
  accent,
  accentEdge = "top",
  tone = "default",
  className,
  style,
  children,
  ...rest
}: HTMLAttributes<HTMLElement> & {
  as?: ElementType;
  interactive?: boolean;
  accent?: string;
  accentEdge?: "top" | "left";
  tone?: "default" | "raised" | "sunken";
}) {
  const s: CSSProperties | undefined = accent ? ({ ...style, "--team": accent } as CSSProperties) : style;
  return (
    <Tag
      className={cn(
        "relative flex flex-col rounded-sm border border-line",
        tone === "default" && "bg-surface-1",
        tone === "raised" && "bg-surface-2",
        tone === "sunken" && "bg-surface-0",
        accent && (accentEdge === "top" ? "team-bar-top" : "team-bar"),
        interactive &&
          "transition-[border-color,background-color] duration-[var(--dur-1)] ease-apex hover:border-line-strong hover:bg-surface-2 focus-within:border-line-strong",
        className,
      )}
      style={s}
      {...rest}
    >
      {children}
    </Tag>
  );
}

export function CardHeader({
  eyebrow,
  title,
  action,
  className,
}: {
  eyebrow?: ReactNode;
  title?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-3 border-b border-line px-4 py-3", className)}>
      <div className="min-w-0">
        {eyebrow && <p className="type-eyebrow mb-1">{eyebrow}</p>}
        {title && <CardTitle>{title}</CardTitle>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function CardTitle({ as: Tag = "h3", className, children }: { as?: ElementType; className?: string; children: ReactNode }) {
  return <Tag className={cn("type-headline text-ink-1", className)}>{children}</Tag>;
}

export function CardBody({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("flex-1 px-4 py-4", className)}>{children}</div>;
}

export function CardFooter({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("flex items-center justify-between gap-3 border-t border-line px-4 py-2.5 type-meta", className)}>
      {children}
    </div>
  );
}

/**
 * Panel — a titled region (sidebar module, data panel). Renders a <section> with an
 * accessible name derived from its title, a broadcast-style header strip and optional toolbar.
 */
export function Panel({
  title,
  eyebrow,
  actions,
  footer,
  dense = false,
  flush = false,
  className,
  id,
  children,
}: {
  title: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  /** tighter padding for data-heavy panels */
  dense?: boolean;
  /** no body padding (for tables / media that go edge to edge) */
  flush?: boolean;
  className?: string;
  id?: string;
  children: ReactNode;
}) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={cn("flex flex-col rounded-sm border border-line bg-surface-1", className)}
    >
      <header className="flex min-h-11 items-center justify-between gap-3 border-b border-line px-4 py-2">
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden className="h-4 w-[3px] shrink-0 bg-accent" />
          <div className="min-w-0">
            {eyebrow && <p className="type-eyebrow">{eyebrow}</p>}
            <h2
              id={headingId}
              className="truncate font-display text-sm font-bold uppercase tracking-[0.08em] text-ink-1 [font-variation-settings:'wdth'_85]"
            >
              {title}
            </h2>
          </div>
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </header>
      <div className={cn("flex-1", !flush && (dense ? "p-3" : "p-4"))}>{children}</div>
      {footer && <footer className="border-t border-line px-4 py-2.5 type-meta">{footer}</footer>}
    </section>
  );
}
