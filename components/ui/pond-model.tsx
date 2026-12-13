"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Button from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { PlayIcon } from "@/components/ui/icons";

const ENGINE_URL = "/teardown/engine";
const FRAMES = 55;
const DURATION = 900;
const JOB = { id: "aquaguard-v2", parameters: {}, isolated: null, fill: true, annotate: false };

/** The same ink as the still picture, for the frames the engine draws. */
const INK = `
  .pond-buoy [data-fill] { fill: #d4d4d4; stroke: #d4d4d4; stroke-width: .1; stroke-linejoin: round; }
  .pond-buoy [data-line-role] { stroke: #202020; stroke-linejoin: round; stroke-linecap: round; }
  .pond-buoy [data-line-role="outline"] { stroke-width: .35; }
  .pond-buoy [data-line-role="edge"] { stroke-width: .22; }
  .pond-buoy [data-line-role="detail"] { stroke-width: .13; }
  .pond-buoy [data-line-role="texture"] { stroke-width: .09; }
  .pond-buoy [data-ink-fill] { fill: #202020; }
`;

type Flipbook = {
  prepare: (key: string, job: object) => void;
  ready: (key: string) => string[] | null;
};

type Engine = {
  DrawingFlipbook?: {
    create: (spawn: () => Worker, options: object) => Flipbook;
    easeInOutCubic: (t: number) => number;
  };
};

function loadScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error(`Could not load ${src}`));
    };
    document.head.append(script);
  });
}

/**
 * The buoy's exploded drawing. Play puts it together and takes it apart again;
 * the picture opens the full viewer.
 */
export default function PondModel({ className }: { className?: string }) {
  const [busy, setBusy] = useState(false);
  const [started, setStarted] = useState(false);
  const [assembled, setAssembled] = useState(false);
  const geometry = useRef<SVGGElement>(null);
  const flipbook = useRef<Flipbook | null>(null);
  const workers = useRef<Worker[]>([]);
  const frame = useRef(0);

  useEffect(() => {
    const spawned = workers.current;
    const pending = frame;
    return () => {
      cancelAnimationFrame(pending.current);
      for (const worker of spawned.splice(0)) worker.terminate();
      flipbook.current = null;
    };
  }, []);

  /** Draws every frame once, on the first press. */
  async function loadFrames() {
    const engine = window as unknown as Engine;
    if (!engine.DrawingFlipbook) await loadScript(`${ENGINE_URL}/flipbook.js`);
    const { create, easeInOutCubic } = engine.DrawingFlipbook!;
    flipbook.current ??= create(
      () => {
        const worker = new Worker(`${ENGINE_URL}/worker.js`);
        workers.current.push(worker);
        return worker;
      },
      { frames: FRAMES, ease: easeInOutCubic },
    );
    const book = flipbook.current;
    book.prepare(JOB.id, JOB);
    return new Promise<string[]>((resolve, reject) => {
      const giveUp = performance.now() + 20000;
      const wait = () => {
        const frames = book.ready(JOB.id);
        if (frames) resolve(frames);
        else if (performance.now() > giveUp) reject(new Error("The drawing took too long"));
        else frame.current = requestAnimationFrame(wait);
      };
      wait();
    });
  }

  async function play() {
    setBusy(true);
    try {
      const frames = await loadFrames();
      const target = !assembled;
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      let began: number | null = null;
      const step = (now: number) => {
        began ??= now;
        const progress = still ? 1 : Math.min(1, (now - began) / DURATION);
        const index = Math.round((target ? 1 - progress : progress) * (frames.length - 1));
        if (geometry.current) geometry.current.innerHTML = frames[index];
        setStarted(true);
        if (progress < 1) frame.current = requestAnimationFrame(step);
        else {
          setAssembled(target);
          setBusy(false);
        }
      };
      frame.current = requestAnimationFrame(step);
    } catch (error) {
      console.error(error);
      setBusy(false);
    }
  }

  return (
    <Card className={className}>
      <CardHeader
        action={
          <Button
            aria-label={assembled ? "Play disassembly" : "Play assembly"}
            iconOnly
            loading={busy}
            onClick={play}
            shape="pill"
            size="sm"
          >
            <PlayIcon />
          </Button>
        }
        title="Model AquaGuard"
      />
      <Link
        aria-label="Open the full exploded view"
        className="relative block min-h-80 flex-1 overflow-hidden"
        href="/teardown#aquaguard-v2"
      >
        <span className="absolute inset-4 block dark:invert">
          {!started && (
            // eslint-disable-next-line @next/next/no-img-element -- a pre-rendered SVG, nothing to optimise
            <img
              alt="Exploded view of the AquaGuard buoy"
              className="size-full scale-110 object-contain"
              height={297}
              src="/teardown/previews/aquaguard-v2.svg"
              width={420}
            />
          )}
          <svg
            aria-hidden="true"
            className={started ? "pond-buoy size-full scale-110" : "hidden"}
            viewBox="0 0 420 297"
          >
            <style>{INK}</style>
            <g ref={geometry} />
          </svg>
        </span>
      </Link>
    </Card>
  );
}
