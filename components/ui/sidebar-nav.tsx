"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import Tooltip from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export type NavItem = { href: string; label: string; icon: ReactNode };

/** Vertical links, styled like w-components' NavLinks (place "top"). */
export default function SidebarNav({
  collapsed = false,
  items,
  onNavigate,
}: {
  /** Shows the icons alone, each link keeping its name as a tooltip. */
  collapsed?: boolean;
  items: readonly NavItem[];
  onNavigate?: () => void;
}) {
  const path = usePathname();
  const current = items
    .filter((i) => (i.href === "/" ? path === "/" : path === i.href || path.startsWith(`${i.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0];

  return (
    <nav aria-label="Main">
      <ul className="flex flex-col gap-0.5">
        {items.map((item) => {
          const active = item === current;
          return (
            <li key={item.href}>
              <Link
                aria-current={active ? "page" : undefined}
                className={cn(
                  "interactive group relative flex items-center gap-2 whitespace-nowrap rounded-lg px-2.5 py-2 text-ui font-medium",
                  active ? "bg-subtle text-ink-primary" : "text-ink-secondary hover:text-ink-primary",
                )}
                href={item.href}
                onClick={onNavigate}
              >
                <span aria-hidden="true" className="flex [&_svg]:size-5">{item.icon}</span>
                <span className={cn("transition-opacity duration-200 ease-standard", collapsed ? "md:pointer-events-none md:opacity-0" : "md:delay-100")}>{item.label}</span>
                {collapsed ? <Tooltip placement="right">{item.label}</Tooltip> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
