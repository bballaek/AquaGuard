"use client";

import { useEffect } from "react";
import { toast } from "@/components/ui/toast";
import { type PondEvent, usePond } from "@/lib/pond-store";

const SHOW: Record<PondEvent["kind"], typeof toast.info> = {
  warning: toast.warning,
  recovered: toast.success,
  action: toast.info,
};

/** Outside the component, so a remount does not repeat old events. */
let lastShown = 0;

/** Pops up each new pond event, whichever page is open. */
export default function PondToasts() {
  const events = usePond()?.events;
  useEffect(() => {
    // Newest first in the list; show them in the order they happened.
    for (const event of [...(events ?? [])].reverse()) {
      if (event.id <= lastShown) continue;
      lastShown = event.id;
      SHOW[event.kind](event.title, { description: event.detail, id: `pond-${event.id}` });
    }
  }, [events]);
  return null;
}
