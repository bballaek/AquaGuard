"use client";

import {
  createContext,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  use,
  useId,
  useRef,
  useState,
} from "react";
import Field, { control } from "@/components/ui/field";
import { cn } from "@/lib/utils";

type SelectState = {
  anchor: string;
  disabled?: boolean;
  error?: string;
  hasMessage: boolean;
  items: Record<string, string>;
  listId: string;
  open: boolean;
  select: (value: string) => void;
  setOpen: (open: boolean) => void;
  triggerId: string;
  value: string | null;
};

const SelectContext = createContext<SelectState | null>(null);

function useSelect() {
  const state = use(SelectContext);
  if (!state) {
    throw new Error("Select parts must be rendered inside <Select>.");
  }
  return state;
}

/**
 * Picks one option from a list. Assemble it from `Select.Trigger` (holding
 * `Select.Value`) and `Select.Content` (holding `Select.Item`s). The parts are
 * attached to this function, so render them from a client component.
 */
export default function Select({
  children,
  className,
  defaultValue = null,
  disabled,
  error,
  hint,
  items,
  label,
  name,
  onValueChange,
  value: controlled,
}: {
  children: ReactNode;
  className?: string;
  defaultValue?: string | null;
  disabled?: boolean;
  error?: string;
  hint?: string;
  /** Value to visible label. `Select.Value` reads it. */
  items: Record<string, string>;
  /** Visible label. Without it, give `Select.Trigger` an `aria-label`. */
  label?: string;
  /** Submits the value with a form. */
  name?: string;
  onValueChange?: (value: string) => void;
  value?: string | null;
}) {
  const id = useId();
  const [uncontrolled, setUncontrolled] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const value = controlled === undefined ? uncontrolled : controlled;

  const state: SelectState = {
    anchor: `--anchor-${id.replace(/[^a-zA-Z0-9_-]/g, "")}`,
    disabled,
    error,
    hasMessage: Boolean(error || hint),
    items,
    listId: `${id}-list`,
    open,
    select: (next) => {
      setUncontrolled(next);
      onValueChange?.(next);
    },
    setOpen,
    triggerId: id,
    value,
  };

  const parts = (
    <SelectContext value={state}>
      {children}
      {name && <input name={name} type="hidden" value={value ?? ""} />}
    </SelectContext>
  );

  return label ? (
    <Field className={className} error={error} hint={hint} id={id} label={label}>
      {parts}
    </Field>
  ) : (
    <div className={cn("w-full", className)}>{parts}</div>
  );
}

function Trigger({
  "aria-label": ariaLabel,
  children,
}: {
  "aria-label"?: string;
  children: ReactNode;
}) {
  const state = useSelect();

  return (
    <button
      aria-controls={state.listId}
      aria-describedby={state.hasMessage ? `${state.triggerId}-message` : undefined}
      aria-expanded={state.open}
      aria-haspopup="listbox"
      aria-invalid={state.error ? true : undefined}
      aria-label={ariaLabel}
      className={cn(control, "flex cursor-pointer items-center justify-between gap-2 text-left")}
      disabled={state.disabled}
      id={state.triggerId}
      onKeyDown={(event) => {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          document.getElementById(state.listId)?.showPopover();
        }
      }}
      popoverTarget={state.listId}
      role="combobox"
      style={{ anchorName: state.anchor } as CSSProperties}
      type="button"
    >
      {children}
      <svg
        aria-hidden="true"
        className="size-4 shrink-0 text-ink-secondary"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
        viewBox="0 0 16 16"
      >
        <path d="m5 6 3-3 3 3M5 10l3 3 3-3" />
      </svg>
    </button>
  );
}

function Value({ placeholder }: { placeholder?: string }) {
  const { items, value } = useSelect();

  return value === null ? (
    <span className="truncate text-ink-secondary">{placeholder}</span>
  ) : (
    <span className="truncate">{items[value] ?? value}</span>
  );
}

function Content({ children }: { children: ReactNode }) {
  const state = useSelect();
  const typed = useRef({ text: "", time: 0 });

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const options = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="option"]')];
    const current = options.indexOf(document.activeElement as HTMLElement);
    const moves: Record<string, number> = {
      ArrowDown: Math.min(current + 1, options.length - 1),
      ArrowUp: Math.max(current - 1, 0),
      End: options.length - 1,
      Home: 0,
    };

    if (event.key in moves) {
      event.preventDefault();
      options[moves[event.key]]?.focus();
    } else if (event.key === "Tab") {
      // Hand focus back first, so Tab continues from the trigger.
      document.getElementById(state.triggerId)?.focus();
      event.currentTarget.hidePopover();
    } else if (event.key.length === 1 && event.key !== " ") {
      const now = event.timeStamp;
      const previous = now - typed.current.time < 500 ? typed.current.text : "";
      typed.current = { text: previous + event.key.toLowerCase(), time: now };
      options
        .find((option) => option.textContent?.toLowerCase().startsWith(typed.current.text))
        ?.focus();
    }
  }

  return (
    <div
      aria-labelledby={state.triggerId}
      className={cn(
        "inset-auto m-0 mt-1 max-h-64 overflow-y-auto overscroll-contain rounded-panel border border-line bg-popover p-1 text-ui text-popover-foreground shadow-lg",
        "scale-95 opacity-0 transition-[opacity,scale,display,overlay] transition-discrete duration-150 ease-standard open:scale-100 open:opacity-100 starting:open:scale-95 starting:open:opacity-0",
        "not-supports-[position-area:top]:inset-0 not-supports-[position-area:top]:m-auto not-supports-[position-area:top]:h-fit not-supports-[position-area:top]:w-64",
      )}
      id={state.listId}
      onKeyDown={onKeyDown}
      onToggle={(event) => {
        const isOpen = event.newState === "open";
        state.setOpen(isOpen);
        if (isOpen) {
          const list = event.currentTarget;
          const target =
            list.querySelector<HTMLElement>('[aria-selected="true"]') ??
            list.querySelector<HTMLElement>('[role="option"]');
          target?.focus();
        }
      }}
      popover="auto"
      role="listbox"
      style={
        {
          minWidth: "anchor-size(width)",
          positionAnchor: state.anchor,
          positionArea: "bottom span-right",
          positionTryFallbacks: "flip-block, flip-inline",
        } as CSSProperties
      }
    >
      {children}
    </div>
  );
}

function Item({ children, value }: { children: ReactNode; value: string }) {
  const state = useSelect();
  const selected = state.value === value;

  function choose() {
    state.select(value);
    document.getElementById(state.listId)?.hidePopover();
    document.getElementById(state.triggerId)?.focus();
  }

  return (
    <div
      aria-selected={selected}
      className="flex h-9 cursor-pointer select-none items-center justify-between gap-3 rounded-panel-inner px-2.5 outline-hidden hover:bg-subtle focus:bg-subtle"
      onClick={choose}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          choose();
        }
      }}
      onPointerMove={(event) => event.currentTarget.focus({ preventScroll: true })}
      role="option"
      tabIndex={-1}
    >
      <span className="truncate">{children}</span>
      <svg
        aria-hidden="true"
        className={cn("size-4 shrink-0", !selected && "invisible")}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        viewBox="0 0 16 16"
      >
        <path d="m3 8.5 3.5 3.5L13 4.5" />
      </svg>
    </div>
  );
}

Select.Trigger = Trigger;
Select.Value = Value;
Select.Content = Content;
Select.Item = Item;
