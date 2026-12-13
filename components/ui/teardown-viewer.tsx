"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import Button from "@/components/ui/button";
import Checkbox from "@/components/ui/checkbox";
import { CloseIcon, MinusIcon, PlusIcon, RefreshIcon, SlidersIcon } from "@/components/ui/icons";
import Popover from "@/components/ui/popover";
import SegmentedControl from "@/components/ui/segmented-control";
import Select from "@/components/ui/select";
import Slider from "@/components/ui/slider";
import ThemeSwitcher from "@/components/ui/theme-switcher";
import { toast } from "@/components/ui/toast";

/* ---------- types ---------- */

type Part = { id: string; name: string };
type Param = { key: string; label: string; min: number; max: number; step?: number; default: number; unit?: string };
type Drawing = {
  /** The "3d" camera as [azimuth, elevation], where a drag starts from. */
  angle?: [number, number];
  /** Names the drawing on its switch. */
  short?: string;
  id: string;
  title: string;
  description: string;
  concept?: boolean;
  initialView?: string;
  parts: Part[];
  parameters: Param[];
  colors?: { hues?: Record<string, number>; fills?: string[] };
};
type DState = {
  params: Record<string, number>;
  explosion: number;
  preset: string;
  annotate: boolean;
  selectedPart: string;
  isolated: string | null;
  /** Where the camera stands; "3d" is the drawing's own angle. */
  camera: string;
};
type Ink = { base: number | null; parts: Record<string, number>; filled: string[] };
type Target = DState & { fill: boolean };
type Status = "rendering" | "ready" | "failed";

/** The drawing engine, loaded from `public/teardown/engine`. */
type Engine = {
  TechnicalSheet: {
    width: number;
    height: number;
    axisDash: string;
    linework: Record<string, Record<string, number>>;
    linecap: (role: string) => string;
    slug: (name: string) => string;
  };
  DrawingRenderQueue: { create: (worker: Worker) => { request: (job: object, options: object) => Promise<{ markup: string }> } };
  DrawingFlipbook: {
    create: (spawn: () => Worker, options: object) => {
      prepare: (key: string, job: object) => void;
      ready: (key: string) => string[] | null;
    };
    easeInOutCubic: (t: number) => number;
  };
  DrawingExport: { save: (node: Element, format: string, options: object) => Promise<void> };
};

const engine = () => window as unknown as Engine;

/* ---------- ink ---------- */

const NS = "http://www.w3.org/2000/svg";
const ENGINE_URL = "/teardown/engine";
const GRAPHITE = "#202020";
const DEFAULT_HUE = 250;
const HUE_INK = { lightness: 0.52, maxChroma: 0.2 };
const RENDER_DELAY = 120;
const PLAY_DURATION = 700;
const STORAGE_KEY = "teardown-colors";
const GEOMETRY_KEYS = ["params", "explosion", "isolated", "annotate", "camera"];
/** Coarse drawing used while a drag is turning the model. */
const DRAFT = { draft: true, sample: 0.2 };
/** Degrees turned for each pixel dragged. */
const TURN = 0.4;
const STRAIGHT_ANGLES: Record<string, [number, number]> = {
  top: [-90, 90],
  front: [-90, 0],
  bottom: [-90, -90],
  left: [180, 0],
  right: [0, 0],
};
const CAMERA_OPTIONS = [
  { label: "3D", value: "3d" },
  { label: "Top", value: "top" },
  { label: "Front", value: "front" },
  { label: "Bottom", value: "bottom" },
  { label: "Left", value: "left" },
  { label: "Right", value: "right" },
];

function linearRgb(hue: number, chroma: number) {
  const angle = (hue * Math.PI) / 180;
  const a = chroma * Math.cos(angle);
  const b = chroma * Math.sin(angle);
  const l = (HUE_INK.lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (HUE_INK.lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (HUE_INK.lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

function inkFromHue(hue: number) {
  let low = 0;
  let high = HUE_INK.maxChroma;
  for (let i = 0; i < 20; i++) {
    const chroma = (low + high) / 2;
    if (linearRgb(hue, chroma).every((x) => x >= -1e-4 && x <= 1 + 1e-4)) low = chroma;
    else high = chroma;
  }
  return `#${linearRgb(hue, low)
    .map((x) => {
      const v = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
      return Math.round(Math.min(1, Math.max(0, v)) * 255)
        .toString(16)
        .padStart(2, "0");
    })
    .join("")}`;
}

const HUE_STOPS = Array.from({ length: 13 }, (_, i) => inkFromHue(i * 30)).join(", ");
const inkColor = (hue: number | null) => (hue === null ? GRAPHITE : inkFromHue(hue));
const tint = (hex: string) =>
  `#${[1, 3, 5]
    .map((i) =>
      Math.round(255 - (255 - parseInt(hex.slice(i, i + 2), 16)) * 0.18)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
const isFilled = (ink: { filled: string[] }, part: string) => ink.filled.includes(part);
const hasFill = (ink: Ink) => ink.filled.length > 0;
const resolveInk = (ink: Ink) => ({
  base: inkColor(ink.base),
  parts: Object.fromEntries(Object.entries(ink.parts).map(([part, hue]) => [part, inkFromHue(hue)])),
});
type ResolvedInk = ReturnType<typeof resolveInk>;

const defaultInk = (d: Drawing): Ink => ({
  base: null,
  parts: { ...d.colors?.hues },
  filled: [...(d.colors?.fills ?? [])],
});
const defaultParams = (d: Drawing) => Object.fromEntries(d.parameters.map((p) => [p.key, p.default]));
const initialState = (d: Drawing): DState => ({
  params: defaultParams(d),
  explosion: (d.initialView ?? (d.parts.length === 1 ? "assembled" : "exploded")) === "assembled" ? 0 : 1,
  preset: "technical",
  annotate: true,
  selectedPart: "all",
  isolated: null,
  camera: "3d",
});

/* ---------- svg ---------- */

function createSvg(name: string, attributes: Record<string, string | number> = {}) {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  return node;
}

function styleGeometry(group: Element, preset: string, ink: ResolvedInk, fills: { filled: string[] }) {
  const sheet = engine().TechnicalSheet;
  const weights = sheet.linework[preset];
  const inkFor = (el: Element) => ink.parts[(el.closest("[data-item]") as HTMLElement | null)?.dataset.item ?? ""] || ink.base;
  const font = getComputedStyle(document.documentElement).getPropertyValue("--font-sans").trim() || "Inter, Arial, sans-serif";
  for (const el of group.querySelectorAll("[data-annotation]")) el.setAttribute("font-family", font);
  for (const el of group.querySelectorAll<SVGElement>("[data-fill]")) {
    const color = ink.parts[el.dataset.fill ?? ""] || ink.base;
    const filled = isFilled(fills, el.dataset.fill ?? "");
    const paper = !filled && (el.dataset.covers || "").split(" ").some((part) => isFilled(fills, part));
    const paint = filled ? tint(color) : paper ? "white" : "none";
    el.style.setProperty("--drawing-ink", color);
    if (filled || paper) el.dataset.filled = filled ? "tint" : "paper";
    else delete el.dataset.filled;
    el.setAttribute("fill", paint);
    el.setAttribute("stroke", paint);
    el.setAttribute("stroke-width", "0.1");
    el.setAttribute("stroke-linejoin", "round");
  }
  (group as SVGElement).style.setProperty("--drawing-ink", ink.base);
  for (const part of group.querySelectorAll<SVGElement>("[data-item]")) {
    part.style.setProperty("--drawing-ink", ink.parts[part.dataset.item ?? ""] || ink.base);
  }
  for (const el of group.querySelectorAll<SVGElement>("[data-ink-fill]")) {
    el.style.removeProperty("fill");
    el.setAttribute("fill", inkFor(el));
  }
  for (const el of group.querySelectorAll<SVGElement>("[data-line-role]")) {
    const role = el.dataset.lineRole ?? "detail";
    const weight = weights[role] ?? weights.detail;
    el.style.removeProperty("stroke");
    el.setAttribute("stroke", inkFor(el));
    el.setAttribute("stroke-width", String(weight));
    el.setAttribute("stroke-linecap", sheet.linecap(role));
    el.setAttribute("stroke-linejoin", "round");
    if (role === "axis") el.setAttribute("stroke-dasharray", sheet.axisDash);
    el.style.display = weight ? "" : "none";
  }
}

/** Marks the labels to draw in: each leader line traces, then its name slides out, one after another. */
function enterAnnotations(group: Element) {
  const labels = group.querySelector("[data-annotations]");
  if (!labels) return;
  [...labels.children].forEach((item, index) => {
    (item as SVGElement).style.setProperty("--stagger", String(index));
    item.querySelector("path")?.setAttribute("pathLength", "1");
    const anchor = item.querySelector("text")?.getAttribute("text-anchor");
    (item as SVGElement).style.setProperty("--annotation-from", anchor === "end" ? "8px" : "-8px");
  });
  labels.removeAttribute("data-enter");
  // Reading a layout property restarts the animations if the labels were already shown.
  void (labels as SVGElement).getBoundingClientRect();
  labels.setAttribute("data-enter", "");
}

function stripPreviewHooks(node: Element) {
  node.removeAttribute("role");
  node.removeAttribute("aria-labelledby");
  for (const el of node.querySelectorAll("[data-ink-fill]")) el.removeAttribute("data-ink-fill");
  for (const el of node.querySelectorAll<SVGElement>("[data-fill]")) {
    if (!el.dataset.filled) el.remove();
    el.removeAttribute("data-covers");
    el.removeAttribute("data-filled");
  }
  for (const el of node.querySelectorAll<SVGElement>("[style]")) {
    el.style.removeProperty("--drawing-ink");
    if (!el.style.length) el.removeAttribute("style");
  }
  return node;
}

function loadScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Could not load ${src}`));
    document.head.append(script);
  });
}

const spawnWorker = () => new Worker(`${ENGINE_URL}/worker.js`);

/* ---------- icons ---------- */

function PartsIcon() {
  return (
    <svg aria-hidden="true" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" viewBox="0 0 16 16">
      <path d="m8 1.5 5.5 3.2v6.6L8 14.5l-5.5-3.2V4.7L8 1.5ZM8 8l5.5-3.3M2.5 4.7 8 8v6.5" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg aria-hidden="true" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" viewBox="0 0 16 16">
      <path d="M8 2.5v7.5M5 7l3 3 3-3M3 12v1.5h10V12" />
    </svg>
  );
}

function ExplodedIcon() {
  return (
    <svg aria-hidden="true" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.5" viewBox="0 0 24 24">
      <path d="M4 4h6v6H4zM14 4h6v6h-6zM9 14h6v6H9z" />
    </svg>
  );
}

function AssembledIcon() {
  return (
    <svg aria-hidden="true" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" viewBox="0 0 24 24">
      <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3zM4 7.5l8 4.5 8-4.5M12 12v9" />
    </svg>
  );
}

const VIEW_OPTIONS = [
  { label: "Expanded", value: "exploded" },
  { label: "Assembled", value: "assembled" },
] as const;

const VIEW_ICONS = [
  { icon: <ExplodedIcon />, label: "Expanded", value: "exploded" },
  { icon: <AssembledIcon />, label: "Assembled", value: "assembled" },
] as const;

const LINEWORK = { technical: "Technical", patent: "Fine patent", service: "Service manual" };

/* ---------- component ---------- */

/**
 * A viewer for the exploded technical drawings the `teardown` skill builds. The
 * drawing engine (projection, hidden-line removal, export) runs from
 * `public/teardown/engine`; everything a person touches is a component of this project.
 */
export default function TeardownViewer({ backHref }: { backHref: string }) {
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const [ready, setReady] = useState(false);
  const viewportRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const drawingRef = useRef<HTMLDivElement>(null);
  const core = useRef({
    drawings: [] as Drawing[],
    states: new Map<string, DState>(),
    prefs: {} as Record<string, Ink>,
    selected: null as unknown as Drawing,
    zoom: 1,
    status: "rendering" as Status,
    exportBusy: false,
    crop: false,
    transparent: false,
    colorTarget: "all",
    svg: null as SVGSVGElement | null,
    geometry: null as SVGGElement | null,
    selection: null as SVGSVGElement | null,
    selectionBox: null as SVGRectElement | null,
    enter: true,
    playback: null as { value: number; frame: number } | null,
    renderer: null as ReturnType<Engine["DrawingRenderQueue"]["create"]> | null,
    flipbook: null as ReturnType<Engine["DrawingFlipbook"]["create"]> | null,
    drag: null as { x: number; y: number; left: number; top: number; moved: boolean; orbit: [number, number] | null } | null,
    turning: false,
    turnAgain: false,
  });
  const c = core.current;

  const state = () => c.states.get(c.selected.id) as DState;
  const colors = () => {
    const ink = (c.prefs[c.selected.id] ??= defaultInk(c.selected));
    ink.filled ??= defaultInk(c.selected).filled;
    return ink;
  };
  const save = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(c.prefs));
    } catch {}
  };
  const flipbookKey = (subject: Drawing, target: Target) => JSON.stringify([subject.id, target.params, target.fill, target.annotate, target.camera]);

  /* zoom and fit */
  const renderZoom = useCallback((reset = false) => {
    const viewport = viewportRef.current;
    const stage = stageRef.current;
    const drawing = drawingRef.current;
    if (!viewport || !stage || !drawing) return;
    const sheet = engine().TechnicalSheet;
    const pad = window.innerWidth <= 740 ? 12 : 24;
    const fit = Math.min((viewport.clientWidth - pad * 2) / sheet.width, (viewport.clientHeight - pad * 2) / sheet.height);
    const w = sheet.width * fit * core.current.zoom;
    const h = sheet.height * fit * core.current.zoom;
    drawing.style.width = `${w}px`;
    drawing.style.height = `${h}px`;
    stage.style.width = `${w + pad * 2}px`;
    stage.style.height = `${h + pad * 2}px`;
    viewport.style.overflow = core.current.zoom > 1 ? "auto" : "hidden";
    viewport.toggleAttribute("data-pannable", core.current.zoom > 1);
    if (reset) {
      viewport.scrollLeft = 0;
      viewport.scrollTop = 0;
    }
  }, []);

  const setZoom = (value: number) => {
    const viewport = viewportRef.current;
    const stage = stageRef.current;
    if (!viewport || !stage) return;
    const center = [
      (viewport.scrollLeft + viewport.clientWidth / 2) / stage.offsetWidth,
      (viewport.scrollTop + viewport.clientHeight / 2) / stage.offsetHeight,
    ];
    c.zoom = Math.max(0.25, Math.min(4, value));
    renderZoom();
    viewport.scrollLeft = center[0] * stage.offsetWidth - viewport.clientWidth / 2;
    viewport.scrollTop = center[1] * stage.offsetHeight - viewport.clientHeight / 2;
    bump();
  };
  const stepZoom = (steps: number) => setZoom((Math.round(c.zoom * 100) + steps * 5) / 100);
  const fitZoom = () => {
    c.zoom = 1;
    renderZoom(true);
    bump();
  };

  /* selection outline */
  const updateSelection = () => {
    const { selection, selectionBox, geometry } = c;
    if (!selection || !selectionBox) return;
    const s = state();
    const part = s.isolated === null ? geometry?.querySelector<SVGGraphicsElement>(`[data-item="${s.selectedPart}"]`) : null;
    selection.toggleAttribute("hidden", !part);
    if (!part) return;
    const box = part.getBBox();
    selectionBox.setAttribute("x", String(box.x - 2));
    selectionBox.setAttribute("y", String(box.y - 2));
    selectionBox.setAttribute("width", String(box.width + 4));
    selectionBox.setAttribute("height", String(box.height + 4));
  };

  const restyle = () => {
    if (c.geometry) styleGeometry(c.geometry, state().preset, resolveInk(colors()), colors());
    updateSelection();
    bump();
  };

  /* rendering */
  const setStatus = (status: Status) => {
    c.status = status;
    viewportRef.current?.setAttribute("aria-busy", String(status === "rendering"));
    bump();
  };

  const requestGeometry = (subject: Drawing, target: Target, fitExplosion: number, options: object, extra?: object) =>
    (c.renderer as NonNullable<typeof c.renderer>).request(
      { id: subject.id, parameters: target.params, explosion: target.explosion, fitExplosion, isolated: target.isolated, fill: target.fill, annotate: target.annotate, view: target.camera, steady: target.camera.includes(","), ...extra },
      options,
    );

  const mountGeometry = (result: { markup: string }, subject: Drawing, target: Target) => {
    const sheet = engine().TechnicalSheet;
    const node = createSvg("svg", {
      xmlns: NS,
      width: `${sheet.width}mm`,
      height: `${sheet.height}mm`,
      viewBox: `0 0 ${sheet.width} ${sheet.height}`,
      role: "img",
      "aria-labelledby": "art-title art-description",
    }) as SVGSVGElement;
    const part = subject.parts.find((p) => p.id === target.isolated);
    const title = createSvg("title", { id: "art-title" });
    title.textContent = `${subject.title} · ${part ? part.name : `${target.explosion ? "exploded" : "assembled"} view`}`;
    const desc = createSvg("desc", { id: "art-description" });
    desc.textContent = subject.description + (part ? ` Isolated component: ${part.name}.` : "");
    const group = createSvg("g", { id: "geometry" }) as SVGGElement;
    group.innerHTML = result.markup;
    node.append(title, desc, createSvg("rect", { id: "paper", width: sheet.width, height: sheet.height, fill: "white" }), group);
    return { node, group };
  };

  const stopPlayback = () => {
    if (!c.playback) return;
    cancelAnimationFrame(c.playback.frame);
    c.playback = null;
    drawingRef.current?.toggleAttribute("data-playing", false);
    c.svg?.querySelector("[data-leaving]")?.remove();
  };

  const render = async (delay = 0) => {
    const subject = c.selected;
    stopPlayback();
    setStatus("rendering");
    try {
      const target: Target = { ...structuredClone(state()), fill: hasFill(colors()) };
      const result = await requestGeometry(subject, target, Math.max(target.explosion, 1), { preview: true, delay });
      if (c.playback) return;
      const mounted = mountGeometry(result, subject, target);
      c.svg = mounted.node;
      c.geometry = mounted.group;
      drawingRef.current?.replaceChildren(mounted.node, c.selection as Node);
      styleGeometry(mounted.group, state().preset, resolveInk(colors()), colors());
      if (c.enter) {
        c.enter = false;
        enterAnnotations(mounted.group);
      }
      setStatus("ready");
      updateSelection();
      renderZoom();
      if (subject.parts.length > 1 && target.isolated === null) {
        c.flipbook?.prepare(flipbookKey(subject, target), { id: subject.id, parameters: target.params, isolated: null, fill: target.fill, annotate: target.annotate, view: target.camera, steady: target.camera.includes(",") });
      }
    } catch (error) {
      if ((error as Error).name === "AbortError") return;
      console.error(error);
      toast.error("Could not update the drawing. Restore the settings and try again.");
      setStatus("failed");
    }
  };

  const play = (to: number) => {
    const s = state();
    const target: Target = { ...s, fill: hasFill(colors()) };
    const frames = s.isolated === null && c.geometry ? c.flipbook?.ready(flipbookKey(c.selected, target)) : null;
    if (!frames || matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    if (!c.playback && s.explosion !== 0 && s.explosion !== 1) return false;
    const geometry = c.geometry as SVGGElement;
    const last = frames.length - 1;
    const start = c.playback?.value ?? s.explosion * last;
    const end = to * last;
    if (c.playback) cancelAnimationFrame(c.playback.frame);
    c.svg?.querySelector("[data-leaving]")?.remove();
    const labels = to === 0 && !c.playback && geometry.querySelector("[data-annotations]");
    if (labels) {
      const leaving = createSvg("g", { "data-leaving": "" });
      leaving.append(...labels.cloneNode(true).childNodes);
      geometry.after(leaving);
    }
    const duration = (PLAY_DURATION * Math.abs(end - start)) / last;
    const current = { value: start, frame: 0 };
    let began: number | null = null;
    c.playback = current;
    drawingRef.current?.toggleAttribute("data-playing", true);
    const step = (now: number) => {
      began ??= now;
      const progress = duration ? Math.min(1, (now - began) / duration) : 1;
      current.value = start + (end - start) * progress;
      geometry.innerHTML = frames[Math.round(current.value)];
      styleGeometry(geometry, state().preset, resolveInk(colors()), colors());
      if (progress < 1) current.frame = requestAnimationFrame(step);
      else {
        // Labels return with the parts once they have settled.
        c.enter = to === 1 && state().annotate;
        render();
      }
    };
    // Starting the clock after the restyle has painted keeps its cost from skipping frames.
    current.frame = requestAnimationFrame(() => {
      current.frame = requestAnimationFrame(step);
    });
    return true;
  };

  /* state changes */
  const update = (patch: Partial<DState>, delay = 0) => {
    if (patch.annotate) c.enter = true;
    Object.assign(state(), patch);
    bump();
    if (GEOMETRY_KEYS.some((key) => key in patch)) render(delay);
    else restyle();
  };

  const setView = (view: "exploded" | "assembled") => {
    const explosion = view === "assembled" ? 0 : 1;
    if (!play(explosion)) {
      update({ explosion });
      return;
    }
    state().explosion = explosion;
    bump();
  };

  const choosePart = (id: string) => update(state().isolated === null ? { selectedPart: id } : { selectedPart: id, isolated: id === "all" ? null : id });

  const editColors = (change: (ink: Ink) => void) => {
    const filled = hasFill(colors());
    change(colors());
    if (hasFill(colors()) !== filled) render();
    else restyle();
    save();
  };

  const selectDrawing = (id: string) => {
    c.selected = c.drawings.find((d) => d.id === id) ?? c.drawings[0];
    c.zoom = 1;
    c.colorTarget = "all";
    c.enter = true;
    history.replaceState(null, "", `#${c.selected.id}`);
    bump();
    render();
    renderZoom(true);
  };

  const resetDrawing = () => {
    c.states.set(c.selected.id, initialState(c.selected));
    Object.assign(colors(), defaultInk(c.selected));
    save();
    c.colorTarget = "all";
    bump();
    render();
    fitZoom();
  };

  /* download */
  const download = async (format: string, partOnly = false) => {
    if (c.status !== "ready" || c.exportBusy) return;
    c.exportBusy = true;
    bump();
    const subject = c.selected;
    const target: Target = { ...structuredClone(state()), fill: hasFill(colors()) };
    const filled = [...colors().filled];
    const ink = resolveInk(colors());
    const crop = partOnly || c.crop;
    const transparent = c.transparent;
    try {
      let source: Element;
      if (partOnly) {
        target.isolated = target.selectedPart;
        const mounted = mountGeometry(await requestGeometry(subject, target, target.explosion, {}), subject, target);
        styleGeometry(mounted.group, target.preset, ink, { filled });
        source = mounted.node;
      } else {
        source = (c.svg as SVGSVGElement).cloneNode(true) as Element;
      }
      const part = subject.parts.find((p) => p.id === target.isolated);
      const filename = [
        subject.id,
        part ? engine().TechnicalSheet.slug(part.name) : target.explosion ? "exploded" : "assembled",
        target.preset,
        crop ? "cropped" : null,
        transparent ? "transparent" : null,
      ]
        .filter(Boolean)
        .join("-");
      const metadata = {
        subject: subject.id,
        concept: subject.concept !== false,
        parameters: target.params,
        explosion: target.explosion,
        linework: target.preset,
        annotate: target.annotate,
        view: target.camera,
        steady: target.camera.includes(","),
        isolated: target.isolated,
        colors: ink,
        fills: subject.parts.map((p) => p.id).filter((id) => filled.includes(id)),
      };
      await engine().DrawingExport.save(stripPreviewHooks(source), format, { filename, crop, transparent, metadata });
      toast.success(`${format.toUpperCase()} saved`);
    } catch (error) {
      console.error(error);
      toast.error(`The ${format.toUpperCase()} export failed. Please try again.`);
    } finally {
      c.exportBusy = false;
      bump();
    }
  };

  const openPanel = (label: string) => document.querySelector<HTMLElement>(`[popover][aria-label="${label}"]`)?.showPopover();

  /* start up */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      for (const file of ["sheet", "render-queue", "flipbook", "export"]) await loadScript(`${ENGINE_URL}/${file}.js`);
      const drawings: Drawing[] = await (await fetch(`${ENGINE_URL}/data.json`)).json();
      if (cancelled) return;
      try {
        c.prefs = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      } catch {}
      c.drawings = drawings;
      c.states = new Map(drawings.map((d) => [d.id, initialState(d)]));
      c.selected = drawings.find((d) => d.id === location.hash.slice(1)) ?? drawings[0];
      c.renderer = engine().DrawingRenderQueue.create(spawnWorker());
      c.flipbook = engine().DrawingFlipbook.create(spawnWorker, {
        size: Math.min(Math.max((navigator.hardwareConcurrency || 4) - 2, 2), 6),
        ease: engine().DrawingFlipbook.easeInOutCubic,
      });
      const sheet = engine().TechnicalSheet;
      const selection = createSvg("svg", { id: "selection", viewBox: `0 0 ${sheet.width} ${sheet.height}`, "aria-hidden": "true", hidden: "" }) as SVGSVGElement;
      const box = createSvg("rect", { id: "selection-box", rx: 1, fill: "none", "stroke-width": 0.5, "stroke-dasharray": "2 2" }) as SVGRectElement;
      selection.append(box);
      c.selection = selection;
      c.selectionBox = box;
      setReady(true);
      // The PDF libraries are only needed to export, so they load after the drawing shows.
      loadScript(`${ENGINE_URL}/jspdf.js`).then(() => loadScript(`${ENGINE_URL}/svg2pdf.js`)).catch(console.error);
    })().catch((error) => {
      console.error(error);
      toast.error("Could not load the drawing engine.");
    });
    return () => {
      cancelled = true;
    };
  }, [c]);

  useEffect(() => {
    if (!ready) return;
    history.replaceState(null, "", `#${c.selected.id}`);
    render();
    const viewport = viewportRef.current;
    if (!viewport) return;
    const observer = new ResizeObserver(() => renderZoom());
    observer.observe(viewport);
    return () => observer.disconnect();
    // The first render and the observer run once, when the engine is ready.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  /* viewport interaction */
  /** Redraws for the latest angle, one frame at a time, without labels. */
  const drawTurn = async () => {
    if (c.turning) {
      c.turnAgain = true;
      return;
    }
    c.turning = true;
    do {
      c.turnAgain = false;
      const subject = c.selected;
      const target: Target = { ...structuredClone(state()), fill: false, annotate: false };
      try {
        const result = await requestGeometry(subject, target, Math.max(target.explosion, 1), {}, DRAFT);
        if (c.drag?.orbit && c.geometry && c.selected === subject) {
          c.geometry.innerHTML = result.markup;
          styleGeometry(c.geometry, state().preset, resolveInk(colors()), colors());
        }
      } catch (error) {
        console.error(error);
        break;
      }
    } while (c.turnAgain && c.drag?.orbit);
    c.turning = false;
  };

  /* A drag turns the model; once zoomed in, it moves around the sheet instead. */
  const onPointerDown = (event: React.PointerEvent<HTMLElement>) => {
    const viewport = event.currentTarget;
    c.drag = null;
    if (event.button !== 0 || !event.isPrimary) return;
    const start = { x: event.clientX, y: event.clientY, left: viewport.scrollLeft, top: viewport.scrollTop, moved: false };
    if (c.zoom > 1) {
      if (event.pointerType === "mouse") c.drag = { ...start, orbit: null };
      return;
    }
    const { camera } = state();
    const home = c.selected.angle;
    const dragged = camera.includes(",") ? (camera.split(",").map(Number) as [number, number]) : null;
    const from = dragged ?? STRAIGHT_ANGLES[camera] ?? home;
    if (from) c.drag = { ...start, orbit: from };
  };
  const onPointerMove = (event: React.PointerEvent<HTMLElement>) => {
    const drag = c.drag;
    if (!drag || event.buttons !== 1) return;
    const viewport = event.currentTarget;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 4) return;
      drag.moved = true;
      viewport.setPointerCapture(event.pointerId);
      viewport.toggleAttribute("data-panning", true);
      if (drag.orbit) {
        stopPlayback();
        c.svg?.querySelector("[data-annotations]")?.remove();
      }
    }
    if (!drag.orbit) {
      viewport.scrollLeft = drag.left - dx;
      viewport.scrollTop = drag.top - dy;
      return;
    }
    const azimuth = Math.round(drag.orbit[0] - dx * TURN);
    const elevation = Math.round(Math.max(-90, Math.min(90, drag.orbit[1] + dy * TURN)));
    state().camera = `${azimuth},${elevation}`;
    drawTurn();
  };
  const onPointerEnd = (event: React.PointerEvent<HTMLElement>) => {
    event.currentTarget.toggleAttribute("data-panning", false);
    const drag = c.drag;
    if (!drag?.orbit || !drag.moved) return;
    // Kept as "moved", so the click that ends a drag does not pick a part.
    drag.orbit = null;
    c.enter = state().annotate;
    bump();
    render();
  };
  const onDrawingClick = (event: React.MouseEvent) => {
    if (c.status === "rendering" || c.drag?.moved) return;
    const target = event.target as Element;
    const part = (target.closest("[data-item]") as HTMLElement | null)?.dataset.item ?? (target.closest("[data-filled=tint]") as HTMLElement | null)?.dataset.fill;
    if (!part) return;
    choosePart(part);
    openPanel("Parts");
  };
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!["+", "=", "-", "0"].includes(event.key)) return;
    event.preventDefault();
    if (event.key === "0") fitZoom();
    else stepZoom(event.key === "-" ? -1 : 1);
  };

  /* ---------- view ---------- */

  if (!ready) {
    return (
      <div aria-busy="true" className="flex h-dvh items-center justify-center text-ui text-ink-secondary" role="status">
        Loading drawings…
      </div>
    );
  }

  const subject = c.selected;
  const s = state();
  const ink = colors();
  const assembly = subject.parts.length > 1;
  const unavailable = c.status !== "ready" || c.exportBusy;
  const noPart = s.selectedPart === "all";
  const partItems: Record<string, string> = { all: "All parts", ...Object.fromEntries(subject.parts.map((p) => [p.id, p.name])) };
  const colorTarget = c.colorTarget in partItems ? c.colorTarget : "all";
  const hue = colorTarget === "all" ? ink.base : (ink.parts[colorTarget] ?? ink.base);
  const mixed = colorTarget === "all" && Object.values(ink.parts).some((value) => value !== ink.base);
  const fillOn = colorTarget === "all" ? subject.parts.every((p) => isFilled(ink, p.id)) : isFilled(ink, colorTarget);
  const dot = Object.keys(ink.parts).length ? `conic-gradient(${HUE_STOPS})` : inkColor(ink.base);

  const divider = <span aria-hidden="true" className="mx-1 h-4 w-px shrink-0 bg-line max-sm:hidden" />;

  return (
    <div className="flex h-dvh flex-col bg-canvas text-ink-primary">
      <header className="absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-3 p-4 sm:p-6">
        <SegmentedControl
          label="Drawing"
          onChange={selectDrawing}
          options={c.drawings.map((d) => ({ label: d.short ?? d.title, value: d.id }))}
          tall
          value={subject.id}
        />
        <SegmentedControl
          className="max-sm:order-last max-sm:w-full"
          label="Camera"
          onChange={(camera) => update({ camera })}
          options={CAMERA_OPTIONS}
          tall
          value={s.camera}
        />
        <a
          aria-label="Close"
          className="interactive pressable inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-ink-secondary hover:bg-subtle hover:text-ink-primary"
          href={backHref}
        >
          <CloseIcon />
        </a>
      </header>

      <main
        aria-label="Drawing. Use plus or minus to zoom, and zero to fit."
        className="teardown-viewport min-h-0 flex-1"
        onKeyDown={onKeyDown}
        onPointerCancel={onPointerEnd}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        ref={viewportRef}
        tabIndex={0}
      >
        <div className="teardown-stage" ref={stageRef}>
          {/* The engine mounts the SVG here. */}
          {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- parts are also chosen in the Parts panel */}
          <div className="teardown-drawing" onClick={onDrawingClick} ref={drawingRef} />
        </div>
      </main>

      <p aria-live="polite" className="sr-only" role="status">
        {c.status === "rendering" ? "Updating drawing" : c.status === "ready" ? "Drawing updated" : ""}
      </p>

      <div className="flex shrink-0 justify-center px-3 pt-2 pb-4">
        <div
          aria-label="Drawing controls"
          className="flex max-w-full items-center gap-0.5 rounded-full bg-card pr-1 shadow-custom"
          role="toolbar"
        >
          {assembly && (
            <>
              {/* Words from sm up, icons alone on a phone. */}
              <div className="max-sm:hidden">
                <SegmentedControl flat tall label="View" onChange={setView} options={VIEW_OPTIONS} value={s.explosion === 0 ? "assembled" : "exploded"} />
              </div>
              <div className="sm:hidden">
                <SegmentedControl flat tall iconOnly label="View" onChange={setView} options={VIEW_ICONS} value={s.explosion === 0 ? "assembled" : "exploded"} />
              </div>
            </>
          )}
          {assembly && divider}
          <div className={assembly ? "flex items-center max-sm:pr-1" : "flex items-center pl-1 max-sm:pr-1"}>
            <Button aria-label="Zoom out" disabled={c.zoom <= 0.25} iconOnly onClick={() => stepZoom(-1)} shape="pill" size="sm" variant="ghost">
              <MinusIcon />
            </Button>
            <Button aria-label="Fit to screen" className="min-w-16 max-sm:sr-only" disabled={c.zoom === 1} onClick={fitZoom} shape="pill" size="sm" title="Fit to screen" variant="ghost">
              {Math.round(c.zoom * 100)}%
            </Button>
            <Button aria-label="Zoom in" disabled={c.zoom >= 4} iconOnly onClick={() => stepZoom(1)} shape="pill" size="sm" variant="ghost">
              <PlusIcon />
            </Button>
          </div>
          {divider}
          <Popover
            align="end"
            className="max-sm:hidden"
            label="Colors"
            shape="pill"
            side="top"
            size="sm"
            trigger={
              <>
                <span aria-hidden="true" className="size-3.5 rounded-full shadow-custom" style={{ background: dot }} />
                <span className="max-md:sr-only">Color</span>
              </>
            }
            variant="ghost"
          >
            <div className="flex flex-col gap-3">
              <p className="font-medium">Color</p>
              <Select
                items={partItems}
                label="Apply to"
                onValueChange={(value) => {
                  c.colorTarget = value;
                  bump();
                }}
                value={colorTarget}
              >
                <Select.Trigger>
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  {Object.entries(partItems).map(([value, label]) => (
                    <Select.Item key={value} value={value}>
                      {label}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
              <input
                aria-label="Line hue"
                className="teardown-hue"
                max={360}
                min={0}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  editColors((i) => {
                    if (colorTarget === "all") {
                      i.base = value;
                      i.parts = {};
                    } else {
                      i.parts[colorTarget] = value;
                    }
                  });
                }}
                step={1}
                style={{ background: `linear-gradient(to right, ${HUE_STOPS})` }}
                type="range"
                value={(mixed ? null : hue) ?? DEFAULT_HUE}
              />
              <Checkbox
                checked={fillOn}
                label="Fill"
                onChange={(filled) =>
                  editColors((i) => {
                    const changed = colorTarget === "all" ? subject.parts.map((p) => p.id) : [colorTarget];
                    const rest = i.filled.filter((id) => !changed.includes(id));
                    i.filled = filled ? [...rest, ...changed] : rest;
                  })
                }
              />
              <Button onClick={() => editColors((i) => Object.assign(i, defaultInk(subject)))}>Reset</Button>
            </div>
          </Popover>
          <Popover align="end" className="max-sm:hidden" label="Parts" shape="pill" side="top" size="sm" trigger={<><PartsIcon /><span className="max-md:sr-only">Parts</span></>} variant="ghost">
            <div className="flex flex-col gap-3">
              <p className="font-medium">Parts</p>
              <Select items={partItems} label="Selected part" onValueChange={choosePart} value={s.selectedPart}>
                <Select.Trigger>
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  {Object.entries(partItems).map(([value, label]) => (
                    <Select.Item key={value} value={value}>
                      {label}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
              <div className="grid grid-cols-2 gap-2">
                <Button aria-pressed={s.isolated !== null} disabled={noPart || c.exportBusy} onClick={() => update({ isolated: noPart ? null : s.selectedPart })}>
                  {s.isolated !== null ? "Isolated" : "Isolate"}
                </Button>
                <Button onClick={() => update({ isolated: null, selectedPart: "all" })}>Show all</Button>
                <Button
                  disabled={noPart}
                  onClick={() => {
                    c.colorTarget = s.selectedPart;
                    bump();
                    openPanel("Colors");
                  }}
                >
                  Color part
                </Button>
                <Button disabled={unavailable || noPart} onClick={() => download("svg", true)}>
                  Save SVG
                </Button>
              </div>
            </div>
          </Popover>
          <Popover align="end" className="max-sm:hidden" label="Drawing settings" shape="pill" side="top" size="sm" trigger={<><SlidersIcon /><span className="sr-only">Drawing settings</span></>} variant="ghost">
            <div className="flex flex-col gap-3">
              <p className="font-medium">Drawing</p>
              <Select items={LINEWORK} label="Linework" onValueChange={(preset) => update({ preset })} value={s.preset}>
                <Select.Trigger>
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  {Object.entries(LINEWORK).map(([value, label]) => (
                    <Select.Item key={value} value={value}>
                      {label}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
              <Checkbox checked={s.annotate} label="Annotations" onChange={(annotate) => update({ annotate })} />
              {assembly && (
                <Slider label="Part spacing" max={150} onChange={(value) => update({ explosion: value / 100 }, RENDER_DELAY)} step={5} unit="%" value={Math.round(s.explosion * 100)} />
              )}
              {subject.parameters.map((p) => (
                <Slider
                  key={p.key}
                  label={p.label}
                  max={p.max}
                  min={p.min}
                  onChange={(value) => update({ params: { ...s.params, [p.key]: value } }, RENDER_DELAY)}
                  step={p.step || 1}
                  unit={p.unit ? ` ${p.unit}` : ""}
                  value={s.params[p.key]}
                />
              ))}
              {subject.parameters.length > 0 && <Button onClick={() => update({ params: defaultParams(subject) })}>Reset dimensions</Button>}
              <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
                <span className="text-ink-secondary">Appearance</span>
                <ThemeSwitcher tall />
              </div>
            </div>
          </Popover>
          <Popover align="end" className="max-sm:hidden" label="Download formats" shape="pill" side="top" size="sm" trigger={<><DownloadIcon /><span className="sr-only">Download drawing</span></>} variant="ghost">
            <div className="flex flex-col gap-3">
              <p className="font-medium">Download</p>
              <Checkbox
                checked={c.crop}
                label="Crop to drawing"
                onChange={(crop) => {
                  c.crop = crop;
                  bump();
                }}
              />
              <Checkbox
                checked={c.transparent}
                label="Transparent background"
                onChange={(transparent) => {
                  c.transparent = transparent;
                  bump();
                }}
              />
              {(
                [
                  ["svg", "SVG", "Editable vector"],
                  ["png", "PNG", "300 dpi image"],
                  ["pdf", "PDF", c.crop ? "Cropped vector" : "A3 vector"],
                ] as const
              ).map(([format, name, note]) => (
                <Button className="w-full justify-between!" disabled={unavailable} key={format} onClick={() => download(format)}>
                  <span>{name}</span>
                  <span className="font-normal text-ink-secondary">{note}</span>
                </Button>
              ))}
            </div>
          </Popover>
          <Button aria-label="Reset drawing" className="max-sm:hidden" iconOnly onClick={resetDrawing} shape="pill" size="sm" variant="ghost">
            <RefreshIcon />
          </Button>
        </div>
      </div>
    </div>
  );
}
