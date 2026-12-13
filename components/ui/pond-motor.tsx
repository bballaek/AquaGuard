import ControlCard from "@/components/ui/control-card";
import { FanIcon, StopIcon } from "@/components/ui/icons";
import { type Mode, pondActions, type PondState } from "@/lib/pond-store";
import { cn } from "@/lib/utils";

const MODES: ReadonlyArray<{ label: string; value: Mode }> = [
  { label: "Auto", value: "auto" },
  { label: "Manual", value: "manual" },
];

/** Why the motor is in its present state. */
function reason({ aerator, mode, stopped }: PondState) {
  if (stopped) return "Press stop again to release";
  if (mode === "manual") return "Set by the operator";
  return aerator ? "Started automatically: abnormal reading" : "Starts by itself on an abnormal reading";
}

export default function PondMotor({ pond }: { pond: PondState }) {
  const { aerator, mode, stopped } = pond;
  const state = stopped ? "Emergency stopped" : aerator ? "Running" : "Off";

  return (
    <ControlCard
      locked={stopped}
      mode={mode}
      modes={MODES}
      name="Aerator motor"
      on={aerator}
      onModeChange={pondActions.setMode}
      onPowerChange={pondActions.setAerator}
      powerCaption={aerator ? "Stop motor" : "Start motor"}
      status="The buoy's response device"
      switches={[
        {
          caption: "Emergency stop",
          icon: <StopIcon />,
          label: "Emergency stop",
          on: stopped,
          onChange: pondActions.setStopped,
          safety: true,
        },
      ]}
    >
      <div className="flex items-center gap-4">
        <span
          aria-hidden="true"
          className={cn(
            "grid size-16 shrink-0 place-items-center rounded-full bg-card shadow-custom [&_svg]:size-10",
            stopped ? "text-tone-danger-ink" : aerator ? "animate-spin text-series-1" : "text-ink-faint",
          )}
        >
          {stopped ? <StopIcon /> : <FanIcon />}
        </span>
        <span className="min-w-0">
          <span className="block text-body font-semibold text-ink-primary">{state}</span>
          <span className="block text-ui text-ink-secondary">{reason(pond)}</span>
        </span>
      </div>
    </ControlCard>
  );
}
