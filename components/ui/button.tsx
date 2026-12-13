import type { ComponentProps } from "react";
import Spinner from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

const variants = {
  primary:
    "bg-linear-to-b from-button-primary-from to-button-primary-to text-white shadow-button-primary hover:brightness-95",
  secondary: "bg-card text-card-foreground shadow-custom hover:bg-raised",
  ghost: "text-ink-secondary hover:bg-subtle hover:text-ink-primary",
  danger:
    "bg-linear-to-b from-button-danger-from to-button-danger-to text-white shadow-button-danger hover:brightness-95",
};

const sizes = {
  sm: { text: "h-8 px-3.5", icon: "size-8 shrink-0", gap: "gap-1.5" },
  md: { text: "h-10 px-4.5", icon: "size-10 shrink-0", gap: "gap-2" },
};

const shapes = {
  rounded: "rounded-lg",
  pill: "rounded-full",
};

export default function Button({
  children,
  className,
  iconOnly = false,
  loading = false,
  onClick,
  shape = "rounded",
  size = "md",
  type = "button",
  variant = "secondary",
  ...props
}: ComponentProps<"button"> & {
  /** Swaps the content for a spinner and ignores clicks, without moving focus. */
  loading?: boolean;
  shape?: keyof typeof shapes;
  size?: keyof typeof sizes;
  variant?: keyof typeof variants;
} & (
    | { iconOnly?: false }
    /** A square button holding one icon. It has no text, so it needs a name. */
    | { iconOnly: true; "aria-label": string }
  )) {
  return (
    <button
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      className={cn(
        loading && "relative cursor-progress",
        "interactive pressable inline-flex select-none items-center justify-center whitespace-nowrap border border-transparent bg-origin-border text-ui font-medium disabled:cursor-not-allowed disabled:opacity-50",
        variants[variant],
        sizes[size][iconOnly ? "icon" : "text"],
        shapes[shape],
        className,
      )}
      onClick={(event) => {
        if (loading) {
          // Also stops a submit button from sending the form twice.
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
      type={type}
      {...props}
    >
      {/* Stays in place while loading: it keeps the width and the accessible name. */}
      <span className={cn("inline-flex items-center", sizes[size].gap, loading && "opacity-0")}>
        {children}
      </span>
      {loading && (
        <span className="absolute inset-0 flex items-center justify-center">
          <Spinner />
        </span>
      )}
    </button>
  );
}
