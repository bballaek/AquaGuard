"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BellIcon } from "@/components/ui/icons";
import Tooltip from "@/components/ui/tooltip";
import { usePond } from "@/lib/pond-store";

/** Counts the warnings raised since the Alerts page was last open. */
export default function AlertBell() {
  const events = usePond()?.events;
  const onAlerts = usePathname() === "/alerts";
  const [seen, setSeen] = useState(0);
  const latest = events?.[0]?.id ?? 0;
  if (onAlerts && latest > seen) setSeen(latest);

  const unread = onAlerts ? 0 : (events?.filter((e) => e.kind === "warning" && e.id > seen).length ?? 0);
  const name = unread ? `Alerts, ${unread} unread` : "Alerts";

  return (
    <Link
      aria-label={name}
      // Same look as the profile button beside it.
      className="interactive pressable group relative grid size-8 place-items-center rounded-full bg-card text-ink-primary shadow-custom hover:bg-subtle hover:shadow-custom-hover"
      href="/alerts"
    >
      <BellIcon />
      {unread > 0 && (
        <span
          aria-hidden="true"
          className="absolute -top-1 -right-1 grid h-4 min-w-4 place-items-center rounded-full bg-tone-danger-ink px-1 text-caption leading-none text-canvas tabular-nums"
        >
          {unread > 9 ? "9+" : unread}
        </span>
      )}
      <Tooltip>Alerts</Tooltip>
    </Link>
  );
}
