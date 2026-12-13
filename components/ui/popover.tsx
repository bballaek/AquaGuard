import { type ComponentProps, type CSSProperties, type ReactNode, useId } from "react";
import Button from "@/components/ui/button";
import { cn } from "@/lib/utils";

const areas = {
  top: { start: "top span-right", center: "top", end: "top span-left" },
  bottom: { start: "bottom span-right", center: "bottom", end: "bottom span-left" },
  left: { start: "left span-bottom", center: "left", end: "left span-top" },
  right: { start: "right span-bottom", center: "right", end: "right span-top" },
};

/** The gap between trigger and panel. It follows the panel when it flips. */
const gaps = { top: "mb-2", bottom: "mt-2", left: "mr-2", right: "ml-2" };

/**
 * A button that opens a floating panel. Uses the native Popover API, so Escape,
 * clicking outside and focus return work without script. The panel flips to the
 * opposite side when it would leave the viewport.
 */
export default function Popover({
  align = "center",
  children,
  className,
  label,
  padding = "md",
  shape,
  side = "bottom",
  size,
  trigger,
  variant,
}: {
  align?: "start" | "center" | "end";
  children: ReactNode;
  className?: string;
  /** Accessible name of the panel. */
  label: string;
  /** `sm` for a list of rows that run to the edges. */
  padding?: "sm" | "md";
  shape?: ComponentProps<typeof Button>["shape"];
  side?: keyof typeof areas;
  size?: ComponentProps<typeof Button>["size"];
  /** Content of the button that opens the panel. */
  trigger: ReactNode;
  variant?: ComponentProps<typeof Button>["variant"];
}) {
  const id = useId();
  const anchor = `--anchor-${id.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  return (
    <>
      <Button
        className={className}
        popoverTarget={id}
        shape={shape}
        size={size}
        style={{ anchorName: anchor } as CSSProperties}
        variant={variant}
      >
        {trigger}
      </Button>
      <div
        aria-label={label}
        className={cn(
          "inset-auto w-64 rounded-panel border border-line bg-popover text-ui text-popover-foreground shadow-lg",
          "scale-95 opacity-0 transition-[opacity,scale,display,overlay] transition-discrete duration-150 ease-standard open:scale-100 open:opacity-100 starting:open:scale-95 starting:open:opacity-0",
          "m-0 not-supports-[position-area:top]:inset-0 not-supports-[position-area:top]:m-auto not-supports-[position-area:top]:h-fit",
          padding === "sm" ? "p-1" : "p-3",
          gaps[side],
        )}
        id={id}
        popover="auto"
        role="dialog"
        style={
          {
            positionAnchor: anchor,
            positionArea: areas[side][align],
            positionTryFallbacks: "flip-block, flip-inline",
          } as CSSProperties
        }
      >
        {children}
      </div>
    </>
  );
}
