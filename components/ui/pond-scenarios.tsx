import { Card, CardHeader } from "@/components/ui/card";
import { ArrowUpIcon, CircleCheckIcon, DropletIcon, EyeOffIcon } from "@/components/ui/icons";
import { pondActions, type Scenario } from "@/lib/pond-store";
import { cn } from "@/lib/utils";

export const SCENARIOS = [
  { value: "normal", label: "Normal", detail: "All readings in range", icon: <CircleCheckIcon /> },
  { value: "acid", label: "pH drop", detail: "Water turns acidic", icon: <DropletIcon /> },
  { value: "turbid", label: "Murky water", detail: "Sediment stirred up", icon: <EyeOffIcon /> },
  { value: "tds", label: "High TDS", detail: "Dissolved solids build up", icon: <ArrowUpIcon /> },
] as const;

/** The demo's remote: one tile for each thing that can happen to the pond. */
export default function PondScenarios({ value }: { value: Scenario }) {
  return (
    <Card>
      <CardHeader description="Press to see how the system responds" title="Scenarios" />
      <ul className="grid flex-1 grid-cols-2 gap-1">
        {SCENARIOS.map((item) => {
          const active = item.value === value;
          return (
            <li className="flex" key={item.value}>
              <button
                aria-pressed={active}
                className={cn(
                  "interactive pressable flex flex-1 flex-col items-start justify-between gap-3 rounded-panel-inner border p-3 text-left [&_svg]:size-5",
                  active
                    ? "border-series-1 bg-card shadow-custom"
                    : "border-transparent bg-raised hover:bg-subtle",
                )}
                onClick={() => pondActions.setScenario(item.value)}
                type="button"
              >
                <span aria-hidden="true" className={cn("flex", active ? "text-series-1" : "text-ink-secondary")}>
                  {item.icon}
                </span>
                <span>
                  <span className="block text-ui font-semibold text-ink-primary">{item.label}</span>
                  <span className="block text-caption text-ink-secondary">{item.detail}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
