"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef } from "react";
import { Card, CardHeader } from "@/components/ui/card";

/** A live, non-interactive run of the 3D model. The overlay link opens the full viewer. */
export default function PondModel3D({ aerator, className }: { aerator: boolean; className?: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  // The model's aerator wheel follows the real motor state.
  const sync = useCallback(() => {
    frame.current?.contentWindow?.postMessage({ src: "aquaguard", cmd: "aerator", on: aerator }, window.location.origin);
  }, [aerator]);
  useEffect(sync, [sync]);

  return (
    <Card className={className}>
      <CardHeader title="Model AquaGuard 3D" />
      <div className="relative min-h-80 flex-1 overflow-hidden rounded-xl bg-white">
        <iframe
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 size-full border-0"
          loading="lazy"
          onLoad={sync}
          ref={frame}
          src="/model3d/index.html?still&v=25"
          tabIndex={-1}
          title="Live preview of the AquaGuard 3D model"
        />
        <Link aria-label="Open the 3D model" className="absolute inset-0" href="/model-3d" />
      </div>
    </Card>
  );
}
