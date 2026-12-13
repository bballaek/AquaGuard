import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The inset surface. Its radius is the shell radius minus the shell padding. */
const inset =
  "rounded-panel-inner border border-transparent bg-raised shadow-custom";

/** Outer shell. Holds a `CardHeader`, then a `CardPanel` or a `CardList`. */
export function Card({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col rounded-panel border border-transparent bg-card p-1 text-card-foreground shadow-custom",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  action,
  description,
  title,
}: {
  /** Sits opposite the title, e.g. a `Badge` or a small `Button`. */
  action?: ReactNode;
  description?: string;
  title: string;
}) {
  return (
    <div className="flex items-start justify-between gap-2 px-3 pt-2 pb-3">
      <div className="min-w-0">
        <h3 className="truncate text-body font-medium">{title}</h3>
        {description && (
          <p className="truncate text-caption text-ink-secondary">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** Free-form content. */
export function CardPanel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn(inset, "p-4", className)}>{children}</div>;
}

/** Rows separated by hairlines. Each child is an `<li>`. */
export function CardList({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <ul className={cn(inset, "divide-y divide-line overflow-hidden", className)}>
      {children}
    </ul>
  );
}
