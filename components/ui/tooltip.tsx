"use client";

import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

type Side = "bottom" | "top" | "right" | "left";

const GAP = 8;
const EDGE = 8;

/** Picks the side with room, starting from the preferred one, and keeps the tip on screen. */
function place(trigger: DOMRect, tip: { height: number; width: number }, preferred: "bottom" | "right") {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const room = {
    bottom: vh - trigger.bottom - GAP - EDGE >= tip.height,
    top: trigger.top - GAP - EDGE >= tip.height,
    right: vw - trigger.right - GAP - EDGE >= tip.width,
    left: trigger.left - GAP - EDGE >= tip.width,
  };
  const order: Side[] =
    preferred === "right" ? ["right", "left", "bottom", "top"] : ["bottom", "top", "right", "left"];
  const side = order.find((s) => room[s]) ?? preferred;
  const clamp = (value: number, size: number, limit: number) =>
    Math.min(Math.max(value, EDGE), Math.max(EDGE, limit - size - EDGE));

  if (side === "right" || side === "left") {
    return {
      left: side === "right" ? trigger.right + GAP : trigger.left - GAP - tip.width,
      side,
      top: clamp(trigger.top + trigger.height / 2 - tip.height / 2, tip.height, vh),
    };
  }
  return {
    // Lines up with the trigger's trailing edge, then slides in if that runs off the screen.
    left: clamp(trigger.right - tip.width, tip.width, vw),
    side,
    top: side === "bottom" ? trigger.bottom + GAP : trigger.top - GAP - tip.height,
  };
}

const ORIGIN: Record<Side, string> = {
  bottom: "top right",
  left: "right center",
  right: "left center",
  top: "bottom right",
};

/**
 * A label for the element that contains it. Shows on pointer hover and keyboard
 * focus, closes on Escape, and picks the side with room. It is drawn on the body,
 * so a parent that clips its children cannot cut it off.
 */
export default function Tooltip({
  children,
  placement = "bottom",
  shortcut,
}: {
  children: ReactNode;
  /** The side to try first. */
  placement?: "bottom" | "right";
  shortcut?: string;
}) {
  const anchor = useRef<HTMLSpanElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const [trigger, setTrigger] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const [spot, setSpot] = useState<{ left: number; side: Side; top: number } | null>(null);

  useEffect(() => {
    const element = anchor.current?.parentElement;
    if (!element) return;
    setTrigger(element);
    const show = () => setOpen(true);
    const hide = () => setOpen(false);
    const focus = () => {
      if (element.matches(":focus-visible")) setOpen(true);
    };
    element.addEventListener("pointerenter", show);
    element.addEventListener("pointerleave", hide);
    element.addEventListener("focusin", focus);
    element.addEventListener("focusout", hide);
    element.addEventListener("click", hide);
    return () => {
      element.removeEventListener("pointerenter", show);
      element.removeEventListener("pointerleave", hide);
      element.removeEventListener("focusin", focus);
      element.removeEventListener("focusout", hide);
      element.removeEventListener("click", hide);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const hide = () => setOpen(false);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, [open]);

  // Measure after the tip mounts, before it paints, so it never flashes in the wrong spot.
  useLayoutEffect(() => {
    if (!open || !trigger || !tip.current) {
      if (!open) setSpot(null);
      return;
    }
    const size = tip.current.getBoundingClientRect();
    setSpot(place(trigger.getBoundingClientRect(), size, placement));
  }, [open, trigger, placement]);

  return (
    <>
      <span aria-hidden="true" className="hidden" ref={anchor} />
      {trigger
        ? createPortal(
            <MotionConfig reducedMotion="user">
              <AnimatePresence>
                {open ? (
                  <motion.span
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    className={cn(
                      "pointer-events-none fixed z-[60] flex items-center gap-2.5 whitespace-nowrap rounded-full bg-gray-1200 py-1 text-ui font-medium text-gray-100 shadow-float",
                      shortcut ? "pr-1 pl-3" : "px-3",
                    )}
                    exit={{ opacity: 0, y: 8 }}
                    initial={{ opacity: 0, scale: 0.96, y: 4 }}
                    key="tooltip"
                    ref={tip}
                    role="tooltip"
                    style={{
                      left: spot?.left ?? 0,
                      top: spot?.top ?? 0,
                      transformOrigin: ORIGIN[spot?.side ?? "bottom"],
                      visibility: spot ? "visible" : "hidden",
                    }}
                    transition={{ duration: 0.15, ease: "easeOut" }}
                  >
                    {children}
                    {shortcut ? (
                      <kbd className="rounded-full bg-gray-100/25 px-2 py-0.5 font-sans text-caption">{shortcut}</kbd>
                    ) : null}
                  </motion.span>
                ) : null}
              </AnimatePresence>
            </MotionConfig>,
            document.body,
          )
        : null}
    </>
  );
}
