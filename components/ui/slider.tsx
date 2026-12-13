"use client";

import { motion, useReducedMotion, useTransform } from "motion/react";
import { useId, useState } from "react";
import { spring, useSprung } from "@/lib/motion";
import { cn } from "@/lib/utils";

export default function Slider({
  className,
  disabled,
  label,
  max = 100,
  min = 0,
  onChange,
  onCommit,
  step = 1,
  unit = "",
  value,
}: {
  className?: string;
  disabled?: boolean;
  label: string;
  max?: number;
  min?: number;
  onChange: (value: number) => void;
  /** Fires when a drag or key press ends. Send to a device from here. */
  onCommit?: (value: number) => void;
  step?: number;
  /** Shown after the value, e.g. "%". */
  unit?: string;
  /** `null` means there is no reading: a dash, and the slider is disabled. */
  value: number | null;
}) {
  const id = useId();
  const [pressed, setPressed] = useState(false);
  const still = useReducedMotion();
  const off = disabled || value === null;
  const current = value ?? min;
  const text = value === null ? "—" : `${value}${unit}`;
  const fraction = Math.min(Math.max((current - min) / (max - min), 0), 1);
  const position = useSprung(fraction);
  // The thumb is 20px wide and stays inside the track, as the native one does.
  const left = useTransform(position, (at) => `calc(${at} * (100% - 20px))`);
  const width = useTransform(position, (at) => `calc(${at} * (100% - 20px) + 10px)`);

  const release = () => setPressed(false);
  const commit = (input: HTMLInputElement) => onCommit?.(Number(input.value));

  const track = (
    <div className="relative flex h-6 items-center">
      <span
        aria-hidden="true"
        className="absolute inset-x-0 h-2 overflow-hidden rounded-full bg-emphasis outline-1 -outline-offset-1 outline-line"
      >
        <motion.span className="block h-full bg-ink-primary" style={{ width }} />
      </span>
      {/* Unseen, over the drawing: it takes the pointer and the keyboard. */}
      <input
        aria-valuetext={text}
        className="slider peer relative z-10"
        // Dragging the thumb inside a Drawer must not drag the drawer.
        data-vaul-no-drag=""
        disabled={off}
        id={id}
        max={max}
        min={min}
        onBlur={release}
        onChange={(event) => onChange(Number(event.target.value))}
        onKeyUp={(event) => /^(Arrow|Page|Home|End)/.test(event.key) && commit(event.currentTarget)}
        onPointerCancel={release}
        onPointerDown={() => setPressed(true)}
        onPointerUp={(event) => {
          release();
          commit(event.currentTarget);
        }}
        step={step}
        type="range"
        value={current}
      />
      <motion.span
        animate={{ rotate: 45, scale: pressed && !still ? 0.9 : 1 }}
        aria-hidden="true"
        className="pointer-events-none absolute size-5 rounded-sm bg-white shadow-md ring-1 ring-line peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-ring"
        initial={{ rotate: 45 }}
        style={{ left }}
        transition={{ type: "spring", ...spring }}
      />
    </div>
  );

  return (
    <div className={cn("flex flex-col gap-2", off && "opacity-50", className)}>
      <div className="flex items-baseline justify-between gap-2 text-ui">
        <label className="font-medium" htmlFor={id}>
          {label}
        </label>
        <span className="text-ink-secondary tabular-nums">{text}</span>
      </div>
      {track}
    </div>
  );
}
