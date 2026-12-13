import Link from "next/link";
import { Card, CardHeader } from "@/components/ui/card";

/** A live, non-interactive run of the 3D model. The overlay link opens the full viewer. */
export default function PondModel3D({ className }: { className?: string }) {
  return (
    <Card className={className}>
      <CardHeader title="Model AquaGuard 3D" />
      <div className="relative min-h-80 flex-1 overflow-hidden rounded-xl bg-white">
        <iframe
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 size-full border-0"
          loading="lazy"
          src="/model3d/index.html?still&v=23"
          tabIndex={-1}
          title="Live preview of the AquaGuard 3D model"
        />
        <Link aria-label="Open the 3D model" className="absolute inset-0" href="/model-3d" />
      </div>
    </Card>
  );
}
