import { cn } from "@/lib/utils";

/** A hamburger that turns into a cross when `open`. Decorative: the button around it carries the name. */
export default function MenuToggleIcon({ className, open }: { className?: string; open: boolean }) {
  return (
    <svg
      aria-hidden="true"
      className={cn("menu-icon", className)}
      data-open={open ? "" : undefined}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path className="menu-bar menu-bar-top" d="M4 12h16" />
      <path className="menu-bar menu-bar-bottom" d="M4 12h16" />
    </svg>
  );
}
