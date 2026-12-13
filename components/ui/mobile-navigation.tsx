"use client";

import { AnimatePresence, MotionConfig, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useRef } from "react";
import MenuToggleIcon from "@/components/ui/menu-toggle-icon";
import type { NavItem } from "@/components/ui/sidebar-nav";
import ThemeSwitcher from "@/components/ui/theme-switcher";
import { cn } from "@/lib/utils";

/** The full-screen menu on phones: big links, then account and appearance. */
export default function MobileNavigation({
  brand,
  items,
  onOpenChange,
  open,
}: {
  brand: ReactNode;
  items: readonly NavItem[];
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) {
  const path = usePathname();
  const close = () => onOpenChange(false);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    // Move focus into the menu, and hand it back to the opener on close.
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButton.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onOpenChange(false);
    };
    document.addEventListener("keydown", onKeyDown);
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.documentElement.style.overflow = overflow;
      opener?.focus();
    };
  }, [open, onOpenChange]);

  const current = items
    .filter((item) => (item.href === "/" ? path === "/" : path === item.href || path.startsWith(`${item.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0];

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {open && (
          <motion.div
            animate={{ opacity: 1 }}
            aria-label="Navigation menu"
            aria-modal="true"
            id="mobile-navigation"
            className="fixed inset-0 z-50 flex flex-col bg-canvas md:hidden"
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            initial={{ opacity: 0 }}
            key="mobile-navigation"
            role="dialog"
            transition={{ duration: 0.25, ease: [0.2, 0, 0, 1] }}
          >
            <div className="flex h-16 shrink-0 items-center justify-between px-5">
              {brand}
              <button
                aria-label="Close navigation menu"
                className="interactive pressable grid size-11 place-items-center rounded-full bg-subtle text-ink-secondary hover:bg-emphasis"
                onClick={close}
                ref={closeButton}
                type="button"
              >
                <MenuToggleIcon className="size-6" open={open} />
              </button>
            </div>
            <motion.div
              animate={{ opacity: 1, y: 0 }}
              className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-5 pt-4 pb-8"
              initial={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.25, ease: [0.2, 0, 0, 1] }}
            >
              <nav aria-label="Main navigation" className="flex flex-col">
                {items.map((item) => (
                  <Link
                    aria-current={item === current ? "page" : undefined}
                    className={cn(
                      "interactive flex min-h-12 items-center py-2 text-xl tracking-[-0.01em] text-ink-primary hover:text-ink-secondary",
                      item === current ? "font-medium" : "font-normal",
                    )}
                    href={item.href}
                    key={item.href}
                    onClick={close}
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
              <div className="border-t border-line pt-4">
                <ThemeSwitcher className="w-fit" />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
