"use client";

import { AnimatePresence, MotionConfig, motion } from "motion/react";
import Link from "next/link";
import { ChangelogIcon, SignOutIcon, SlidersIcon, SupportIcon, UserIcon } from "@/components/ui/icons";
import { useEffect, useId, useRef, useState } from "react";

const ITEM =
  "interactive flex items-center gap-2 rounded-lg px-2.5 py-2 text-ui font-medium hover:bg-subtle focus-visible:bg-subtle";

const ITEMS = [
  { href: "/settings", icon: <UserIcon />, label: "Profile" },
  { href: "/changelog", icon: <ChangelogIcon />, label: "Changelog" },
  { href: "/settings", icon: <SlidersIcon />, label: "Settings" },
  { href: "/support", icon: <SupportIcon />, label: "Support" },
];

/** The account button in the header. Opens a small menu of account links. */
export default function ProfileMenu({
  compact = false,
  email = "you@example.com",
  initial = "B",
  variant = "header",
}: {
  /** In the sidebar: show only the avatar, for the narrow rail. */
  compact?: boolean;
  email?: string;
  initial?: string;
  /** "sidebar" is a wide row at the foot of the sidebar and opens upward. */
  variant?: "header" | "sidebar";
}) {
  const side = variant === "sidebar";
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      } else if (event.key === "Tab") {
        setOpen(false);
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const items = [...(root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
        const at = items.indexOf(document.activeElement as HTMLElement);
        const step = event.key === "ArrowDown" ? 1 : -1;
        items[(at + step + items.length) % items.length]?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    // Stops a click here from also opening a collapsed sidebar rail.
    <div className="relative" onClick={(event) => event.stopPropagation()} ref={root}>
      <button
        aria-controls={open ? menuId : undefined}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="User menu"
        className={
          side
            ? "interactive pressable flex h-10 w-full items-center gap-2.5 rounded-lg px-1.5 text-left text-ui font-medium text-ink-primary hover:bg-subtle"
            : "interactive pressable grid size-8 place-items-center rounded-full bg-card text-ui font-semibold text-ink-primary shadow-custom hover:bg-subtle hover:shadow-custom-hover"
        }
        onClick={() => setOpen((v) => !v)}
        ref={trigger}
        type="button"
      >
        {side ? (
          <>
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-card text-ui font-semibold shadow-custom">
              {initial}
            </span>
            <span className={`min-w-0 flex-1 truncate transition-opacity duration-200 ${compact ? "opacity-0" : "opacity-100"}`}>
              {email}
            </span>
          </>
        ) : (
          initial
        )}
      </button>
      <MotionConfig reducedMotion="user">
        <AnimatePresence>
          {open ? (
            <motion.div
              className={`absolute z-40 w-56 rounded-xl bg-raised p-1 shadow-float ${side ? "bottom-full left-0 mb-2 origin-bottom-left" : "top-full right-0 mt-2 origin-top-right"}`}
              exit={{ opacity: 0 }}
              id={menuId}
              role="menu"
              transition={{ duration: 0.15, ease: "easeOut" }}
            >
              <p className="truncate px-2.5 py-2 text-ui font-medium text-ink-primary">{email}</p>
              <div aria-hidden="true" className="-mx-1 my-1 h-px bg-line" />
              {ITEMS.map((item) => (
                <Link
                  className={`${ITEM} text-ink-secondary hover:text-ink-primary`}
                  href={item.href}
                  key={item.label}
                  onClick={() => setOpen(false)}
                  role="menuitem"
                >
                  {item.icon}
                  {item.label}
                </Link>
              ))}
              <div aria-hidden="true" className="-mx-1 my-1 h-px bg-line" />
              <Link className={`${ITEM} text-danger`} href="/sign-in" onClick={() => setOpen(false)} role="menuitem">
                <SignOutIcon />
                Sign out
              </Link>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </MotionConfig>
    </div>
  );
}
