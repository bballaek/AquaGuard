import type { ReactNode } from "react";

/** One keyboard key. */
export default function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5.5 min-w-5.5 select-none items-center justify-center rounded-sm border border-transparent bg-subtle px-1 align-middle font-sans text-caption text-ink-secondary shadow-custom">
      {children}
    </kbd>
  );
}
