"use client";

import { type CSSProperties, useSyncExternalStore } from "react";
import { Toaster as Sonner, toast } from "sonner";
import Spinner from "@/components/ui/spinner";

/** Call from client code: `toast()`, `.success`, `.error`, `.warning`, `.info`, `.loading`, `.promise`. */
export { toast };

/** Follows the page's `data-theme`, which may differ from the device setting. */
function subscribeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

const readTheme = () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

/** Mounted once, in the root layout. */
export default function Toaster() {
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => "light" as const);

  return (
    <Sonner
      closeButton
      icons={{ loading: <Spinner /> }}
      // A bottom navigation bar raises this in globals.css, so toasts clear it.
      mobileOffset={{ bottom: "var(--toast-bottom, 16px)" }}
      position="bottom-right"
      // Sonner's dark theme paints the close button from these, over the classes below.
      style={
        {
          "--normal-bg": "transparent",
          "--normal-bg-hover": "var(--color-subtle)",
          "--normal-border": "transparent",
          "--normal-border-hover": "transparent",
          "--normal-text": "var(--color-gray-1100)",
        } as CSSProperties
      }
      theme={theme}
      toastOptions={{
        // Drops Sonner's own look so the classes below apply without `!important`.
        unstyled: true,
        closeButtonAriaLabel: "Dismiss notification",
        classNames: {
          toast:
            "flex w-full items-center gap-2.5 font-sans rounded-panel border border-transparent bg-popover py-3 pr-11 pl-4 text-ui text-popover-foreground shadow-custom",
          content: "flex min-w-0 flex-1 flex-col",
          closeButton:
            "interactive absolute top-3 right-2.5 grid size-6 cursor-pointer place-items-center rounded-md text-ink-secondary opacity-60 hover:bg-subtle hover:opacity-100 focus-visible:opacity-100",
          title: "font-medium",
          description: "text-caption text-ink-secondary",
          // `unstyled` also drops the icon box, which the loading spinner is positioned against.
          icon: "relative flex size-4 shrink-0 items-center justify-center",
          success: "[&>[data-icon]]:text-tone-success-ink",
          error: "[&>[data-icon]]:text-tone-danger-ink",
          warning: "[&>[data-icon]]:text-tone-warning-ink",
          info: "[&>[data-icon]]:text-tone-info-ink",
          actionButton:
            "interactive pressable h-8 shrink-0 cursor-pointer rounded-lg bg-subtle px-3 text-ui font-medium text-ink-primary shadow-custom hover:bg-emphasis",
          cancelButton:
            "interactive pressable h-8 shrink-0 cursor-pointer rounded-lg px-3 text-ui font-medium text-ink-secondary hover:bg-subtle",
        },
      }}
    />
  );
}
