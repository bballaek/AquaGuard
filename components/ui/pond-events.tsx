import { formatTime } from "@/components/ui/pond-chart";
import type { PondEvent } from "@/lib/pond-store";
import { cn } from "@/lib/utils";

const KINDS: Record<PondEvent["kind"], { label: string; tone: string }> = {
  warning: { label: "Warning", tone: "bg-tone-warning-soft text-tone-warning-ink" },
  recovered: { label: "Normal", tone: "bg-tone-success-soft text-tone-success-ink" },
  action: { label: "Command", tone: "bg-tone-info-soft text-tone-info-ink" },
};

export default function PondEvents({ events }: { events: readonly PondEvent[] }) {
  if (events.length === 0) {
    return <p className="text-ui text-ink-secondary">No events yet. Try a scenario on the Overview page.</p>;
  }
  return (
    <ul className="divide-y divide-line rounded-xl bg-card shadow-custom">
      {events.map((item) => (
        <li className="flex items-start gap-3 px-4 py-3" key={item.id}>
          <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-caption", KINDS[item.kind].tone)}>
            {KINDS[item.kind].label}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-ui font-medium text-ink-primary">{item.title}</span>
            <span className="block text-caption text-ink-secondary">{item.detail}</span>
          </span>
          <time className="shrink-0 text-caption text-ink-tertiary tabular-nums" dateTime={new Date(item.time).toISOString()}>
            {formatTime(item.time)}
          </time>
        </li>
      ))}
    </ul>
  );
}
