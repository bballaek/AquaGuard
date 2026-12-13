"use client";

/**
 * A simulated buoy, kept in the browser's memory so every page sees the same
 * pond. To use a real ESP32, call `push()` with its readings in place of
 * `simulate()`, and send the aerator command to the board.
 */
import { useSyncExternalStore } from "react";
import { formatValue, judge, METRICS, type MetricKey, type Reading } from "@/lib/pond";

export type Scenario = "normal" | "acid" | "turbid" | "tds";
export type Mode = "auto" | "manual";

export type PondEvent = {
  id: number;
  time: number;
  kind: "warning" | "recovered" | "action";
  title: string;
  detail: string;
};

export type PondState = {
  readings: readonly Reading[];
  /** Rules broken by the latest reading. */
  problems: Partial<Record<MetricKey, string>>;
  events: readonly PondEvent[];
  scenario: Scenario;
  mode: Mode;
  aerator: boolean;
  /** Emergency stop: nothing may run until a person releases it. */
  stopped: boolean;
};

/** One tick stands for one scheduled measurement, sped up for the demo. */
const TICK_MS = 2000;
const HISTORY = 40;

const TARGETS: Record<Scenario, Record<MetricKey, number>> = {
  normal: { ph: 7.4, tds: 320, turbidity: 22 },
  acid: { ph: 5.9, tds: 330, turbidity: 24 },
  turbid: { ph: 7.3, tds: 340, turbidity: 85 },
  tds: { ph: 7.5, tds: 640, turbidity: 28 },
};
const NOISE: Record<MetricKey, number> = { ph: 0.05, tds: 6, turbidity: 1.2 };

let state: PondState | null = null;
let nextId = 1;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function simulate(previous: Reading, scenario: Scenario, time: number): Reading {
  const reading = { ...previous, time };
  for (const { key } of METRICS) {
    // Drifts a third of the way to the target each tick.
    const pull = (TARGETS[scenario][key] - previous[key]) * 0.35;
    reading[key] = previous[key] + pull + (Math.random() - 0.5) * 2 * NOISE[key];
  }
  return reading;
}

function seed(): PondState {
  const now = Date.now();
  let reading: Reading = { time: now - HISTORY * TICK_MS, ...TARGETS.normal };
  const readings = Array.from({ length: HISTORY }, (_, i) => {
    reading = simulate(reading, "normal", now - (HISTORY - 1 - i) * TICK_MS);
    return reading;
  });
  return { readings, problems: {}, events: [], scenario: "normal", mode: "auto", aerator: false, stopped: false };
}

function event(kind: PondEvent["kind"], title: string, detail: string): PondEvent {
  return { id: nextId++, time: Date.now(), kind, title, detail };
}

/** The safety rules, applied after every change. They outrank mode and buttons. */
function applyRules(next: PondState): PondState {
  const alarmed = Object.keys(next.problems).length > 0;
  const aerator = next.stopped ? false : next.mode === "auto" ? alarmed : next.aerator;
  if (aerator === next.aerator) return next;
  const why = next.stopped
    ? "Emergency stop"
    : next.mode === "manual"
      ? "By the operator"
      : aerator
        ? "Auto rule: abnormal reading"
        : "Auto rule: readings back to normal";
  const log = event("action", aerator ? "Aerator motor on" : "Aerator motor off", why);
  return { ...next, aerator, events: [log, ...next.events].slice(0, 100) };
}

function set(next: PondState) {
  state = applyRules(next);
  listeners.forEach((listener) => listener());
}

function push(reading: Reading) {
  if (!state) return;
  const previous = state.readings.at(-1);
  const problems: PondState["problems"] = {};
  const logs: PondEvent[] = [];
  for (const metric of METRICS) {
    const { key, label } = metric;
    const problem = judge(metric, reading[key], previous?.[key]);
    const before = state.problems[key];
    if (problem) {
      problems[key] = problem;
      // Also when it worsens, say from changing fast to out of range.
      if (problem !== before) logs.push(event("warning", problem, `Measured ${formatValue(metric, reading[key])}`));
    } else if (before) {
      logs.push(event("recovered", `${label} back to normal`, `Measured ${formatValue(metric, reading[key])}`));
    }
  }
  set({
    ...state,
    readings: [...state.readings, reading].slice(-HISTORY),
    problems,
    events: [...logs, ...state.events].slice(0, 100),
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  timer ??= setInterval(() => {
    const last = state?.readings.at(-1);
    if (state && last) push(simulate(last, state.scenario, Date.now()));
  }, TICK_MS);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

const getSnapshot = () => (state ??= seed());
const getServerSnapshot = () => null;

/** Null while prerendering, as there is no pond yet. */
export function usePond() {
  return useSyncExternalStore<PondState | null>(subscribe, getSnapshot, getServerSnapshot);
}

export const pondActions = {
  setScenario: (scenario: Scenario) => state && set({ ...state, scenario }),
  setMode: (mode: Mode) => state && set({ ...state, mode }),
  setAerator: (aerator: boolean) => state && !state.stopped && set({ ...state, mode: "manual", aerator }),
  setStopped: (stopped: boolean) => {
    if (!state) return;
    // Released into manual-off, so the motor never restarts by itself.
    set({ ...state, stopped, mode: stopped ? state.mode : "manual" });
  },
};
