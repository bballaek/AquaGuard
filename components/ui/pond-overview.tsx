"use client";

import Link from "next/link";
import { Card, CardHeader, CardList } from "@/components/ui/card";
import PixelNumber from "@/components/ui/pixel-number";
import PondChart from "@/components/ui/pond-chart";
import PondEvents from "@/components/ui/pond-events";
import PondModel3D from "@/components/ui/pond-model-3d";
import PondMotor from "@/components/ui/pond-motor";
import PondScenarios from "@/components/ui/pond-scenarios";
import { formatRange, METRICS } from "@/lib/pond";
import { usePond } from "@/lib/pond-store";
import { cn } from "@/lib/utils";

export default function PondOverview() {
  const pond = usePond();
  const latest = pond?.readings.at(-1);
  if (!pond || !latest) return <p className="text-ink-secondary">Connecting to the simulated buoy…</p>;

  const count = Object.keys(pond.problems).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p
          className={cn(
            "rounded-full px-3 py-1 text-ui font-medium",
            count ? "bg-tone-warning-soft text-tone-warning-ink" : "bg-tone-success-soft text-tone-success-ink",
          )}
          role="status"
        >
          {count ? `${count} ${count > 1 ? "readings need" : "reading needs"} attention` : "Water is within the normal range"}
        </p>
        <p className="text-caption text-ink-secondary">Simulated data · sampled every 2 seconds for the demo</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <PondModel3D aerator={pond.aerator} className="md:col-span-2" />
        <Card>
          <CardHeader description="Measured by the buoy's probes" title="Water quality" />
          <CardList className="flex flex-1 flex-col">
            {METRICS.map((metric) => {
              const problem = pond.problems[metric.key];
              return (
                <li className="flex flex-1 flex-col justify-center gap-2 p-4" key={metric.key}>
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-ui font-medium text-ink-primary">
                      {metric.unit ? `${metric.label} (${metric.unit})` : metric.label}
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-caption",
                        problem
                          ? "bg-tone-warning-soft text-tone-warning-ink"
                          : "bg-tone-success-soft text-tone-success-ink",
                      )}
                    >
                      {problem ? "Abnormal" : "Normal"}
                    </span>
                  </span>
                  <PixelNumber size="sm" value={latest[metric.key].toFixed(metric.digits)} />
                  <span className={cn("text-caption", problem ? "text-tone-warning-ink" : "text-ink-secondary")}>
                    {problem ?? `Normal ${formatRange(metric)}`}
                  </span>
                </li>
              );
            })}
          </CardList>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <PondMotor pond={pond} />
        <PondScenarios value={pond.scenario} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {METRICS.map((metric) => (
          <PondChart key={metric.key} metric={metric} readings={pond.readings} />
        ))}
      </div>

      <section aria-labelledby="events-title" className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h2 className="text-body font-semibold text-ink-primary" id="events-title">
            Recent events
          </h2>
          <Link className="text-ui text-ink-secondary underline hover:text-ink-primary" href="/alerts">
            View all
          </Link>
        </div>
        <PondEvents events={pond.events.slice(0, 4)} />
      </section>
    </div>
  );
}
