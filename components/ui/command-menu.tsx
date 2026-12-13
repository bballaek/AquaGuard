"use client";

import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { SearchIcon } from "@/components/ui/icons";
import Kbd from "@/components/ui/kbd";
import { cn } from "@/lib/utils";

export type Command = {
  label: string;
  onSelect: () => void;
  icon?: ReactNode;
  /** Extra words the search matches, such as an English name. */
  keywords?: string;
  /** Pressed one after the other while the menu is closed, such as ["g", "d"]. */
  shortcut?: readonly [string, string];
};

const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform);
const subscribe = () => () => {};

function isTyping(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.matches("input, textarea, select, [role=combobox]"))
  );
}

/**
 * A search button and the menu it opens: type to filter, arrows to move, Enter
 * to run. ⌘K or Ctrl+K opens it from anywhere, so mount only one per page.
 */
export default function CommandMenu({
  className,
  commands,
}: {
  className?: string;
  commands: readonly Command[];
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const leader = useRef({ key: "", time: 0 });
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const mac = useSyncExternalStore(subscribe, isMac, () => true);

  const needle = query.trim().toLowerCase();
  const results = commands.filter((command) =>
    `${command.label} ${command.keywords ?? ""}`.toLowerCase().includes(needle),
  );

  function open() {
    setQuery("");
    setActive(0);
    dialog.current?.showModal();
  }

  function run(command: Command) {
    dialog.current?.close();
    command.onSelect();
  }

  const onShortcut = useEffectEvent((event: KeyboardEvent) => {
    // The physical key, so shortcuts also work with a Thai keyboard layout.
    const key = event.code.replace("Key", "").toLowerCase();

    if ((event.metaKey || event.ctrlKey) && key === "k") {
      event.preventDefault();
      if (dialog.current?.open) {
        dialog.current.close();
      } else if (!document.querySelector("dialog:modal")) {
        open();
      }
      return;
    }

    if (
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.repeat ||
      isTyping(event.target) ||
      document.querySelector("dialog:modal, [data-vaul-drawer]")
    ) {
      return;
    }

    const first = event.timeStamp - leader.current.time < 1000 ? leader.current.key : "";
    const match = commands.find(
      (command) => command.shortcut?.[0] === first && command.shortcut[1] === key,
    );
    leader.current = match ? { key: "", time: 0 } : { key, time: event.timeStamp };
    if (match) {
      event.preventDefault();
      match.onSelect();
    }
  });

  useEffect(() => {
    document.addEventListener("keydown", onShortcut);
    return () => document.removeEventListener("keydown", onShortcut);
  }, []);

  function move(index: number) {
    const next = (index + results.length) % results.length;
    setActive(next);
    document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: "nearest" });
  }

  function onKeyDown(event: ReactKeyboardEvent) {
    if (event.nativeEvent.isComposing || results.length === 0) {
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      move(active + (event.key === "ArrowDown" ? 1 : -1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      run(results[active]);
    }
  }

  return (
    <>
      {/* Phones: the icon alone. */}
      <button
        aria-haspopup="dialog"
        aria-label="Search"
        className="interactive pressable grid size-9 place-items-center rounded-md text-ink-secondary hover:bg-subtle hover:text-ink-primary md:hidden [&_svg]:size-5"
        onClick={open}
        type="button"
      >
        <SearchIcon />
      </button>
      <button
        aria-haspopup="dialog"
        className={cn(
          "interactive pressable inline-flex h-[34px] select-none items-center gap-3 rounded-full border border-line bg-card pr-1.5 pl-3 text-ui font-medium text-ink-secondary hover:text-ink-primary max-md:hidden",
          className,
        )}
        onClick={open}
        type="button"
      >
        <span className="flex items-center gap-2">
          <SearchIcon />
          Search
        </span>
        <span aria-hidden="true" className="flex gap-1">
          <Kbd>{mac ? "⌘" : "Ctrl"}</Kbd>
          <Kbd>K</Kbd>
        </span>
      </button>
      <dialog
        aria-label="Search"
        className="mx-auto mt-24 mb-auto w-full max-w-[calc(100%-1.25rem)] sm:max-w-2xl scale-95 overflow-hidden rounded-panel border border-line bg-card p-0 text-card-foreground opacity-0 shadow-lg transition-[opacity,scale,display,overlay] transition-discrete duration-150 ease-standard backdrop:bg-canvas/70 open:scale-100 open:opacity-100 starting:open:scale-95 starting:open:opacity-0"
        onClick={(event) => {
          // The children cover the box, so only the backdrop hits the dialog itself.
          if (event.target === event.currentTarget) {
            event.currentTarget.close();
          }
        }}
        ref={dialog}
      >
        <div className="p-1.5">
          <input
            aria-activedescendant={results.length ? `${id}-${active}` : undefined}
            aria-autocomplete="list"
            aria-controls={`${id}-list`}
            aria-expanded="true"
            aria-label="Search"
            autoComplete="off"
            className="h-12 w-full rounded-panel-inner border border-line bg-raised px-3.5 text-body outline-hidden placeholder:text-ink-secondary"
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Search or type a command…"
            role="combobox"
            spellCheck={false}
            value={query}
          />
        </div>
        <div
          aria-label="Search results"
          className="max-h-[min(24rem,calc(100dvh-14rem))] scroll-py-1.5 overflow-y-auto overscroll-contain px-1.5 pb-1.5"
          id={`${id}-list`}
          role="listbox"
        >
          {results.map((command, index) => (
            <div
              aria-selected={index === active}
              className={cn(
                "flex h-10 cursor-pointer select-none items-center gap-2.5 rounded-10 px-2.5 text-ui font-medium",
                index === active && "bg-subtle",
              )}
              id={`${id}-${index}`}
              key={command.label}
              // Keeps focus in the search field.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => run(command)}
              onPointerMove={() => setActive(index)}
              role="option"
            >
              <span
                className={cn(
                  "flex size-4 shrink-0",
                  index === active ? "text-ink-primary" : "text-ink-faint",
                )}
              >
                {command.icon}
              </span>
              <span className="min-w-0 flex-1 truncate">{command.label}</span>
              {command.shortcut && (
                <span className="flex items-center gap-1.5 text-caption font-normal text-ink-secondary pointer-coarse:hidden">
                  <Kbd>{command.shortcut[0].toUpperCase()}</Kbd>
                  then
                  <Kbd>{command.shortcut[1].toUpperCase()}</Kbd>
                </span>
              )}
            </div>
          ))}
        </div>
        {results.length === 0 && (
          <p className="px-4 pb-6 text-center text-ui text-ink-secondary" role="status">
            No results
          </p>
        )}
        <div className="flex justify-end gap-4 border-t border-line bg-raised px-3 py-2 text-ui text-ink-secondary pointer-coarse:hidden">
          <span className="flex items-center gap-1.5">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd>
            Move
          </span>
          <span className="flex items-center gap-1.5">
            <Kbd>↵</Kbd>
            Select
          </span>
          <span className="flex items-center gap-1.5">
            <Kbd>esc</Kbd>
            Close
          </span>
        </div>
      </dialog>
    </>
  );
}
