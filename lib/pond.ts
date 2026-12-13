/** What the buoy measures, and the fixed rules that judge it. No React here. */

export type MetricKey = "ph" | "tds" | "turbidity";

export type Reading = { time: number } & Record<MetricKey, number>;

export type Level = "normal" | "warning";

export type Metric = {
  key: MetricKey;
  label: string;
  unit: string;
  digits: number;
  /** Safe range. Example values: tune them against the real pond. */
  min?: number;
  max?: number;
  /** A change this large between two readings counts as abnormal. */
  jump: number;
  /** The span the chart draws. */
  domain: readonly [number, number];
};

export const METRICS: readonly Metric[] = [
  { key: "ph", label: "pH", unit: "", digits: 2, min: 6.5, max: 8.5, jump: 0.5, domain: [5, 10] },
  { key: "tds", label: "TDS", unit: "mg/L", digits: 0, max: 500, jump: 100, domain: [0, 800] },
  { key: "turbidity", label: "Turbidity", unit: "NTU", digits: 1, max: 50, jump: 20, domain: [0, 120] },
];

export function formatValue(metric: Metric, value: number) {
  return `${value.toFixed(metric.digits)}${metric.unit ? ` ${metric.unit}` : ""}`;
}

export function formatRange({ min, max, unit }: Metric) {
  const suffix = unit ? ` ${unit}` : "";
  if (min !== undefined && max !== undefined) return `${min}–${max}${suffix}`;
  return max !== undefined ? `up to ${max}${suffix}` : `at least ${min}${suffix}`;
}

/** Why a reading is abnormal, or null when it is fine. */
export function judge(metric: Metric, value: number, previous?: number): string | null {
  if (metric.min !== undefined && value < metric.min) return `${metric.label} below range`;
  if (metric.max !== undefined && value > metric.max) return `${metric.label} above range`;
  if (previous !== undefined && Math.abs(value - previous) >= metric.jump) {
    return `${metric.label} changing too fast`;
  }
  return null;
}
