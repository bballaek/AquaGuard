"use client";

import { type ReactNode, useId } from "react";
import { cn } from "@/lib/utils";

export default function SegmentedControl<Value extends string>({
  className,
  disabled,
  flat = false,
  iconOnly = false,
  label,
  onChange,
  options,
  shape = "pill",
  tall = false,
  value,
}: {
  className?: string;
  disabled?: boolean;
  /** No surface of its own, for sitting inside a bar that has one. */
  flat?: boolean;
  /** Shows each option's icon alone; its label stays as the name and tooltip. */
  iconOnly?: boolean;
  label: string;
  onChange: (value: Value) => void;
  options: ReadonlyArray<{ icon?: ReactNode; label: string; value: Value }>;
  /** `rounded` is taller, with square-ish corners, to sit in a block of rows. */
  shape?: "pill" | "rounded";
  /** A 40px pill, to match a toolbar of 32px buttons with room around it. */
  tall?: boolean;
  value: Value;
}) {
  const name = useId();
  const index = options.findIndex((option) => option.value === value);
  const round = shape === "pill" ? "rounded-full" : "rounded-md";

  return (
    <div
      aria-label={label}
      className={cn(
        "relative grid select-none auto-cols-fr grid-flow-col p-1",
        !flat && "bg-card shadow-custom",
        shape === "pill" ? "rounded-full border border-transparent" : "h-11 rounded-lg",
        shape === "pill" && (tall ? "h-10" : "h-8.5"),
        disabled && "opacity-50",
        className,
      )}
      role="radiogroup"
    >
      {/* No highlight when the value matches no option, as with no reading. */}
      {index >= 0 && (
        <span
          aria-hidden="true"
          className={cn(
            "absolute bg-subtle shadow-custom transition-transform duration-300 ease-standard",
            "inset-y-1 left-1",
            round,
          )}
          style={{
            translate: `${index * 100}% 0`,
            width: `calc((100% - 0.5rem) / ${options.length})`,
          }}
        />
      )}
      {options.map((option) => (
        <label
          className={cn(
            "interactive relative flex items-center justify-center whitespace-nowrap font-medium has-focus-visible:outline-2 has-focus-visible:outline-ring",
            "gap-1.5 text-ui",
            disabled ? "cursor-not-allowed" : "cursor-pointer hover:text-ink-primary",
            round,
            iconOnly ? "w-8" : "px-3",
            option.value === value ? "text-ink-primary" : "text-ink-secondary",
          )}
          key={option.value}
          title={iconOnly ? option.label : undefined}
        >
          <input
            checked={option.value === value}
            className="sr-only"
            disabled={disabled}
            name={name}
            onChange={() => onChange(option.value)}
            type="radio"
            value={option.value}
          />
          {option.icon}
          <span className={cn(iconOnly && "sr-only")}>{option.label}</span>
        </label>
      ))}
    </div>
  );
}
