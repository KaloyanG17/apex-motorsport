import type { CSSProperties, ElementType, HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Card — a white "sticker": thick navy outline, rounded corners, hard offset shadow.
 * `interactive` adds the bouncy hover lift (put the <a> inside CardTitle with `after:absolute after:inset-0`).
 * `accent` paints a team/championship colour band on the top (or left) edge.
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
        "sticker relative flex flex-col overflow-hidden",
        tone === "raised" && "!bg-surface-2",
        tone === "sunken" && "!bg-surface-0 !shadow-none",
        accent && (accentEdge === "top" ? "team-bar-top" : "team-bar"),
        interactive && "sticker-hover",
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
    <div className={cn("flex items-start justify-between gap-3 border-b-2 border-line px-5 py-3.5", className)}>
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
  return <div className={cn("flex-1 px-5 py-4", className)}>{children}</div>;
}

export function CardFooter({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("flex items-center justify-between gap-3 border-t-2 border-line px-5 py-3 type-meta", className)}>
      {children}
    </div>
  );
}

/**
 * Panel — a titled sticker region (sidebar module, data panel). Renders a <section> with an
 * accessible name derived from its title, a header strip with a race-red dot, and an optional toolbar.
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
  dense?: boolean;
  flush?: boolean;
  className?: string;
  id?: string;
  children: ReactNode;
}) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    <section id={id} aria-labelledby={headingId} className={cn("sticker flex flex-col overflow-hidden", className)}>
      <header className="flex min-h-12 items-center justify-between gap-3 border-b-2 border-line-strong bg-surface-2 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span aria-hidden className="size-3 shrink-0 rounded-full border-2 border-line-strong bg-accent" />
          <div className="min-w-0">
            {eyebrow && <p className="type-eyebrow">{eyebrow}</p>}
            <h2 id={headingId} className="truncate font-display text-base uppercase text-ink-1">
              {title}
            </h2>
          </div>
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </header>
      <div className={cn("flex-1", !flush && (dense ? "p-3" : "p-5"))}>{children}</div>
      {footer && <footer className="border-t-2 border-line px-4 py-2.5 type-meta">{footer}</footer>}
    </section>
  );
}
