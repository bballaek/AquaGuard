import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Look shared by form controls; height is left to the control. */
const surface =
  "interactive w-full rounded-lg border border-transparent bg-card shadow-custom px-3 text-ui text-card-foreground focus-visible:border-ring focus-visible:shadow-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden aria-invalid:border-danger aria-invalid:focus-visible:border-danger aria-invalid:focus-visible:ring-danger disabled:cursor-not-allowed disabled:opacity-50";

/** A one-line control. */
export const control = `h-10 ${surface}`;

/** A control that grows with several lines. */
export const multiline = `min-h-20 py-2 ${surface}`;

/** Label, control and message. Used by `Input` and `Select`. */
export default function Field({
  children,
  className,
  error,
  hint,
  id,
  label,
}: {
  children: ReactNode;
  className?: string;
  error?: string;
  hint?: string;
  id: string;
  label: string;
}) {
  const message = error ?? hint;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label className="text-ui font-medium text-ink-primary" htmlFor={id}>
        {label}
      </label>
      {children}
      {message && (
        <p
          className={cn("text-caption", error ? "text-danger" : "text-ink-secondary")}
          id={`${id}-message`}
        >
          {message}
        </p>
      )}
    </div>
  );
}
