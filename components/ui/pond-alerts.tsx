"use client";

import PondEvents from "@/components/ui/pond-events";
import { usePond } from "@/lib/pond-store";

export default function PondAlerts() {
  const pond = usePond();
  if (!pond) return <p className="text-ink-secondary">Connecting to the simulated buoy…</p>;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-caption text-ink-secondary">Simulated data · history clears when the page reloads</p>
      <PondEvents events={pond.events} />
    </div>
  );
}
