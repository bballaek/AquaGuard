"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import AlertBell from "@/components/ui/alert-bell";
import CommandMenu from "@/components/ui/command-menu";
import { SidebarIcon } from "@/components/ui/icons";
import MenuToggleIcon from "@/components/ui/menu-toggle-icon";
import MobileNavigation from "@/components/ui/mobile-navigation";
import Logo from "@/components/ui/logo";
import SidebarNav, { type NavItem } from "@/components/ui/sidebar-nav";
import Tooltip from "@/components/ui/tooltip";
import ThemeSwitcher from "@/components/ui/theme-switcher";
import { cn } from "@/lib/utils";

/** Top bar + sidebar frame. On phones the sidebar slides in over the page. */
export default function DashboardShell({
  children,
  items,
}: {
  children: ReactNode;
  items: readonly NavItem[];
}) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(true);
  const rail = collapsed;
  const [mac, setMac] = useState(true);
  useEffect(() => {
    setMac(/Mac|iPhone|iPad/.test(navigator.platform));
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.shiftKey && event.key.toLowerCase() === "s") {
        event.preventDefault();
        setCollapsed((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const router = useRouter();
  const brand = (
    <p className="flex items-center gap-2 whitespace-nowrap text-body font-semibold">
      <Logo />
      AquaGuard
    </p>
  );
  const commands = items.map((item) => ({
    label: item.label,
    icon: item.icon,
    onSelect: () => router.push(item.href),
  }));

  return (
    <>
    {/* Inert while the full-screen menu is open, so focus cannot wander behind it. */}
    <div className="flex flex-1" inert={open}>
      <aside
        className={cn(
          "sticky top-0 z-30 h-dvh shrink-0 transition-[width] duration-300 ease-standard max-md:hidden",
          collapsed ? "w-16" : "w-72",
        )}
      >
        <div
          className={cn(
            "absolute inset-y-0 left-0 w-full border-r border-line bg-raised",
            collapsed && "cursor-e-resize",
          )}
          // The rail opens from anywhere on it, except on a link.
          onClick={(event) => {
            if (collapsed && !(event.target as HTMLElement).closest("a")) setCollapsed(false);
          }}
        >
          <div className="flex h-16 items-center gap-2 px-3">
            {collapsed ? (
              <button
                aria-label="Expand sidebar"
                className="interactive pressable group relative grid size-10 shrink-0 place-items-center rounded-lg text-ink-secondary hover:bg-subtle hover:text-ink-primary"
                onClick={() => setCollapsed(false)}
                type="button"
              >
                <span className="transition-opacity duration-150 group-hover:opacity-0 group-focus-visible:opacity-0">
                  <Logo />
                </span>
                <span className="absolute grid place-items-center opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 [&_svg]:size-5">
                  <SidebarIcon />
                </span>
                <Tooltip placement="right" shortcut={mac ? "⇧⌘S" : "Ctrl ⇧ S"}>
                  Toggle sidebar
                </Tooltip>
              </button>
            ) : (
              <Link aria-label="AquaGuard" className="flex h-10 items-center px-2.5" href="/">
                <p className="flex items-center gap-2 whitespace-nowrap text-body font-semibold">
                  <Logo />
                  AquaGuard
                </p>
              </Link>
            )}
            {!collapsed ? (
              <button
                aria-label="Collapse sidebar"
                className="interactive pressable group relative ml-auto grid size-9 shrink-0 place-items-center rounded-lg text-ink-secondary hover:bg-subtle hover:text-ink-primary [&_svg]:size-5"
                onClick={() => setCollapsed(true)}
                type="button"
              >
                <SidebarIcon wide />
                <Tooltip shortcut={mac ? "⇧⌘S" : "Ctrl ⇧ S"}>Toggle sidebar</Tooltip>
              </button>
            ) : null}
          </div>
          <div className="p-3">
            <SidebarNav collapsed={rail} items={items} />
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
      <header className="sticky top-0 z-20 h-16 border-line sm:border-b bg-canvas/90 backdrop-blur">
        <div className="flex h-full items-center gap-3 px-5">
          <Link aria-label="AquaGuard" className="md:hidden" href="/">
            {brand}
          </Link>
          <div className="ml-auto flex items-center gap-2">
          <CommandMenu commands={commands} />
          <AlertBell />
          <button
            aria-controls="mobile-navigation"
            aria-expanded={open}
            aria-haspopup="dialog"
            aria-label="Open navigation menu"
            className="interactive pressable grid size-10 place-items-center rounded-md text-ink-secondary hover:bg-subtle hover:text-ink-primary md:hidden"
            onClick={() => setOpen((v) => !v)}
            type="button"
          >
            <MenuToggleIcon className="size-6" open={open} />
          </button>
          <div className="flex items-center gap-2 max-md:hidden">
            <ThemeSwitcher />
          </div>
          </div>
        </div>
      </header>

        <main className="min-w-0 flex-1 p-6">{children}</main>
      </div>
    </div>
    <MobileNavigation brand={brand} items={items} onOpenChange={setOpen} open={open} />
    </>
  );
}
