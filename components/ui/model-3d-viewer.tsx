"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import Button from "@/components/ui/button";
import { CloseIcon, MinusIcon, PlusIcon, RefreshIcon } from "@/components/ui/icons";
import SegmentedControl from "@/components/ui/segmented-control";

const SCENES = [
  { label: "Buoy", value: "hero" },
  { label: "Inside", value: "interior" },
] as const;

const FORMS = [
  { label: "Expanded", value: "exploded" },
  { label: "Assembled", value: "assembled" },
] as const;

const STEP = 1.25;

function HomeIcon() {
  return (
    <svg aria-hidden="true" className="size-4 shrink-0" fill="currentColor" viewBox="0 0 16 16">
      <path d="M8 1.5 1.5 7.5h2V14h3.2v-4h2.6v4h3.2V7.5h2z" />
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

/** The rotatable Three.js model, with the same controls as the line drawing. */
export default function Model3DViewer() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [scene, setScene] = useState<"hero" | "interior">("hero");
  const [form, setForm] = useState<"exploded" | "assembled">("assembled");
  const [zoom, setZoom] = useState(1);
  const [labels, setLabels] = useState(true);
  const [shell, setShell] = useState(false);

  function send(message: object) {
    frame.current?.contentWindow?.postMessage({ src: "aquaguard", ...message }, window.location.origin);
  }

  function show(nextScene: typeof scene, nextForm: typeof form) {
    setScene(nextScene);
    setForm(nextForm);
    setZoom(1);
    send({ cmd: "view", v: nextForm === "exploded" ? "exploded" : nextScene });
  }

  function stepZoom(direction: 1 | -1) {
    const next = Math.min(4, Math.max(0.25, zoom * STEP ** direction));
    setZoom(next);
    send({ cmd: "zoom", factor: next / zoom });
  }

  const divider = <span aria-hidden="true" className="mx-1 h-4 w-px shrink-0 bg-line max-sm:hidden" />;

  return (
    <div className="fixed inset-0 flex flex-col bg-canvas text-ink-primary">
      <iframe className="absolute inset-0 size-full border-0" ref={frame} src="/model3d/index.html?v=23" title="Model AquaGuard 3D" />

      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-3 p-4 sm:p-6">
        <div className="pointer-events-auto flex items-center gap-0.5 rounded-full bg-card pr-1 shadow-custom">
          <SegmentedControl flat label="Model" onChange={(value) => show(value, "assembled")} options={SCENES} tall value={scene} />
          <Button aria-label="Home view" iconOnly onClick={() => show(scene, form)} shape="pill" size="sm" variant="ghost">
            <HomeIcon />
          </Button>
        </div>
        <Link
          aria-label="Close"
          className="interactive pressable pointer-events-auto inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-ink-secondary hover:bg-subtle hover:text-ink-primary"
          href="/"
        >
          <CloseIcon />
        </Link>
      </header>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center px-3 pt-2 pb-4">
        <div
          aria-label="Model controls"
          className="pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full bg-card sm:pr-1 shadow-custom"
          role="toolbar"
        >
          <SegmentedControl flat label="View" onChange={(value) => show(scene, value)} options={FORMS} tall value={form} />
          {/* Phones keep only Expanded / Assembled. */}
          <div className="flex items-center gap-0.5 max-sm:hidden">
            {divider}
            <div className="flex items-center max-sm:pr-1">
              <Button aria-label="Zoom out" disabled={zoom <= 0.25} iconOnly onClick={() => stepZoom(-1)} shape="pill" size="sm" variant="ghost">
                <MinusIcon />
              </Button>
              <Button
                aria-label="Fit to screen"
                className="min-w-16 max-sm:sr-only"
                disabled={zoom === 1}
                onClick={() => {
                  setZoom(1);
                  send({ cmd: "camera", dir: "3d" });
                }}
                shape="pill"
                size="sm"
                title="Fit to screen"
                variant="ghost"
              >
                {Math.round(zoom * 100)}%
              </Button>
              <Button aria-label="Zoom in" disabled={zoom >= 4} iconOnly onClick={() => stepZoom(1)} shape="pill" size="sm" variant="ghost">
                <PlusIcon />
              </Button>
            </div>
            {divider}
            <Button
              aria-pressed={labels}
              onClick={() => {
                setLabels(!labels);
                send({ cmd: "labels", on: !labels });
              }}
              shape="pill"
              size="sm"
              variant="ghost"
            >
              {labels ? "Labels on" : "Labels off"}
            </Button>
            <Button
              aria-pressed={shell}
              onClick={() => {
                setShell(!shell);
                send({ cmd: "xray", on: !shell });
              }}
              shape="pill"
              size="sm"
              variant="ghost"
            >
              {shell ? "Shell clear" : "Shell solid"}
            </Button>
            {divider}
            <Button aria-label="Download image" iconOnly onClick={() => send({ cmd: "shot" })} shape="pill" size="sm" variant="ghost">
              <DownloadIcon />
            </Button>
            <Button aria-label="Reset view" iconOnly onClick={() => show(scene, form)} shape="pill" size="sm" variant="ghost">
              <RefreshIcon />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
