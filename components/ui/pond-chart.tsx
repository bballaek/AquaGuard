"use client";

import { useState } from "react";
import { Card, CardHeader, CardPanel } from "@/components/ui/card";
import { formatRange, formatValue, type Metric, type Reading } from "@/lib/pond";
import { cn } from "@/lib/utils";

/** One bar covers this long. */
const BUCKET_MS = 10_000;
const BARS = 7;

export function formatTime(time: number) {
  return new Date(time).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

type Bar = { start: number; low: number; high: number };

/** Groups by clock time, so a bar keeps its readings as new ones arrive. */
function toBars(readings: readonly Reading[], key: Metric["key"]) {
  const bars: Bar[] = [];
  for (const reading of readings) {
    const start = Math.floor(reading.time / BUCKET_MS) * BUCKET_MS;
    const value = reading[key];
    const bar = bars.at(-1);
    if (bar?.start === start) {
      bar.low = Math.min(bar.low, value);
      bar.high = Math.max(bar.high, value);
    } else {
      bars.push({ start, low: value, high: value });
    }
  }
  return bars.slice(-BARS);
}

/** The lowest to highest reading of each period, with the average across them. */
export default function PondChart({ metric, readings }: { metric: Metric; readings: readonly Reading[] }) {
  const [picked, setPicked] = useState<number | null>(null);
  const bars = toBars(readings, metric.key);
  if (bars.length === 0) return null;

  const low = Math.min(...bars.map((bar) => bar.low));
  const high = Math.max(...bars.map((bar) => bar.high));
  const shownValues = readings.filter((r) => r.time >= bars[0].start).map((r) => r[metric.key]);
  const average = shownValues.reduce((sum, value) => sum + value, 0) / shownValues.length;

  // The axis follows the data, but stops zooming at a fraction of an abnormal jump.
  const middle = (low + high) / 2;
  const reach = Math.max(high - low, metric.jump * 0.25) * 0.7;
  const top = (value: number) => ((middle + reach - value) / (reach * 2)) * 100;
  const inView = (value: number | undefined): value is number =>
    value !== undefined && Math.abs(value - middle) < reach;

  const bar = bars.find((item) => item.start === picked);
  const range = (item: Bar) => `${item.low.toFixed(metric.digits)}–${formatValue(metric, item.high)}`;

  return (
    <Card>
      <CardHeader
        action={
          <span className="text-caption text-ink-secondary tabular-nums">
            {bar ? `${formatTime(bar.start)} · ${range(bar)}` : `Normal ${formatRange(metric)}`}
          </span>
        }
        title={metric.label}
      />
      <CardPanel className="flex flex-col gap-3">
        <div
          aria-label={`${metric.label} chart: lowest ${formatValue(metric, low)}, highest ${formatValue(metric, high)}, average ${formatValue(metric, average)}`}
          className="relative h-40"
          onPointerLeave={() => setPicked(null)}
          role="img"
        >
          <div className="absolute inset-y-0 left-16 right-0 flex">
            {bars.map((item) => {
              const outside =
                (metric.min !== undefined && item.low < metric.min) ||
                (metric.max !== undefined && item.high > metric.max);
              return (
                <div
                  className="relative flex-1 border-l border-line-faint first:border-l-0"
                  key={item.start}
                  onPointerDown={() => setPicked(item.start)}
                  onPointerEnter={() => setPicked(item.start)}
                >
                  <div className="absolute inset-x-0 inset-y-1.5">
                    <div
                      className={cn(
                        "absolute left-1/2 min-h-3 w-3 -translate-x-1/2 rounded-full bg-linear-to-b",
                        outside ? "from-tone-warning to-tone-warning/60" : "from-series-1 to-series-1/50",
                        picked !== null && picked !== item.start && "opacity-40",
                      )}
                      style={{ top: `${top(item.high)}%`, height: `${top(item.low) - top(item.high)}%` }}
                    >
                      {(item.high === high || item.low === low) && (
                        <span
                          className={cn(
                            "absolute left-1/2 size-1 -translate-x-1/2 rounded-full bg-card",
                            item.high === high ? "top-1" : "bottom-1",
                          )}
                        />
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pointer-events-none absolute inset-x-0 inset-y-1.5">
            {[metric.min, metric.max].filter(inView).map((limit) => (
              <div
                className="absolute inset-x-0 border-t border-dashed border-tone-warning"
                key={limit}
                style={{ top: `${top(limit)}%` }}
              />
            ))}
            <div className="absolute inset-x-0 border-t border-ink-faint" style={{ top: `${top(average)}%` }}>
              <span className="absolute left-0 -translate-y-1/2 rounded-sm bg-ink-primary px-1.5 text-caption text-canvas tabular-nums">
                Avg {average.toFixed(metric.digits)}
              </span>
            </div>
          </div>
        </div>

        <div aria-hidden="true" className="flex pl-16 text-caption text-ink-tertiary tabular-nums">
          {/* Every other bar is named, so labels never run together on a narrow card. */}
          {bars.map((item, i) => (
            <span className="flex-1 text-center" key={item.start}>
              {(bars.length - 1 - i) % 2 === 0 && `:${String(new Date(item.start).getSeconds()).padStart(2, "0")}`}
            </span>
          ))}
        </div>
      </CardPanel>
    </Card>
  );
}
