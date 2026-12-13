import type { ReactNode } from "react";
import { Card, CardHeader, CardPanel } from "@/components/ui/card";
import { PowerIcon } from "@/components/ui/icons";
import SegmentedControl from "@/components/ui/segmented-control";
import Spinner from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

/** One button of the remote bar. A short hairline parts it from the one before. */
function Key({
  caption,
  disabled,
  icon,
  label,
  danger = false,
  loading = false,
  onClick,
  pressed,
}: {
  caption?: string;
  danger?: boolean;
  disabled?: boolean;
  icon: ReactNode;
  label: string;
  loading?: boolean;
  onClick: () => void;
  pressed: boolean;
}) {
  return (
    <li className="relative flex flex-1 px-1 not-first:before:absolute not-first:before:top-1/2 not-first:before:left-0 not-first:before:h-6 not-first:before:w-px not-first:before:-translate-y-1/2 not-first:before:bg-gray-600">
      <button
        aria-busy={loading}
        aria-disabled={loading || undefined}
        aria-label={label}
        aria-pressed={pressed}
        className={cn(
          "interactive flex h-14 w-full flex-col items-center justify-center gap-1 rounded-md px-2 text-caption font-medium enabled:cursor-pointer enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-40",
          pressed
            ? danger ? "bg-tone-danger-ink text-canvas" : "bg-subtle text-ink-primary shadow-custom"
            : cn(danger ? "text-tone-danger-ink" : "text-ink-primary", "enabled:hover:bg-subtle"),
        )}
        disabled={disabled}
        onClick={() => !loading && onClick()}
        title={label}
        type="button"
      >
        {loading ? <Spinner size="sm" /> : icon}
        {caption}
      </button>
    </li>
  );
}

/**
 * The remote of one device: a power key, its other switches, and its modes if it
 * has any. Whatever is passed as children shows above them, such as a setpoint.
 *
 * `on` is the state the device last confirmed. After `onPowerChange`, pass
 * `command="sending"` until it answers. Everything but power is disabled while
 * the device is off, except a `safety` switch. `locked` blocks power and modes.
 */
export default function ControlCard<Mode extends string>({
  children,
  className,
  command,
  disabled,
  locked = false,
  mode,
  modes,
  name,
  on,
  onModeChange,
  onPowerChange,
  powerCaption,
  status,
  switches = [],
}: {
  children?: ReactNode;
  className?: string;
  command?: "sending" | "failed";
  disabled?: boolean;
  locked?: boolean;
  mode?: Mode;
  /** Leave out for a device with one way of working. Up to four. */
  modes?: ReadonlyArray<{ icon?: ReactNode; label: string; value: Mode }>;
  name: string;
  on: boolean;
  onModeChange?: (mode: Mode) => void;
  onPowerChange: (on: boolean) => void;
  powerCaption?: string;
  status: string;
  /** The keys beside power, such as mute or swing. Icons only; the label names them. */
  switches?: ReadonlyArray<{ icon: ReactNode; label: string; on: boolean; onChange: (on: boolean) => void; safety?: boolean; caption?: string }>;
}) {
  const off = disabled || !on;

  return (
    <Card className={className}>
      <CardHeader
        description={command === "sending" ? "Sending…" : command === "failed" ? "Command failed. Press again." : status}
        title={name}
      />
      {children && <CardPanel className="mb-1">{children}</CardPanel>}
      {modes && mode !== undefined && (
        <SegmentedControl
          className="mb-1"
          disabled={disabled || locked}
          label={`${name} mode`}
          onChange={(next) => onModeChange?.(next)}
          options={modes}
          shape="rounded"
          value={mode}
        />
      )}
      <ul className="flex rounded-panel-inner border border-transparent bg-card py-1 shadow-custom">
        <Key
          disabled={disabled || locked}
          caption={powerCaption}
          icon={<PowerIcon />}
          label={`Turn ${name} on or off`}
          loading={command === "sending"}
          onClick={() => onPowerChange(!on)}
          pressed={on}
        />
        {switches.map((item) => (
          <Key caption={item.caption} danger={item.safety} disabled={item.safety ? disabled : off} icon={item.icon} key={item.label} label={item.label} onClick={() => item.onChange(!item.on)} pressed={item.on} />
        ))}
      </ul>
    </Card>
  );
}
