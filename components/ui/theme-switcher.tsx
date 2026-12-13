"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";
import { MoonIcon, SunIcon, SystemIcon } from "@/components/ui/icons";
import SegmentedControl from "@/components/ui/segmented-control";
import { THEME_EVENT, THEME_KEY, type ThemeChoice } from "@/lib/theme";

const OPTIONS = [
  { icon: <SunIcon />, label: "Light", value: "light" },
  { icon: <MoonIcon />, label: "Dark", value: "dark" },
  { icon: <SystemIcon />, label: "System", value: "system" },
] as const;

function readChoice(): ThemeChoice {
  const stored = localStorage.getItem(THEME_KEY);
  return stored === "light" || stored === "dark" ? stored : "system";
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(THEME_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(THEME_EVENT, onChange);
  };
}

/** Picks light, dark, or the device's setting, and remembers it. */
export default function ThemeSwitcher({ className, tall }: { className?: string; tall?: boolean }) {
  const choice = useSyncExternalStore(subscribe, readChoice, () => "system" as const);

  // In development React can drop the attribute the head script set; put it back.
  useLayoutEffect(() => {
    window.dispatchEvent(new Event(THEME_EVENT));
  }, []);

  return (
    <SegmentedControl
      tall={tall}
      className={className}
      iconOnly
      label="Theme"
      onChange={(value) => {
        localStorage.setItem(THEME_KEY, value);
        window.dispatchEvent(new Event(THEME_EVENT));
      }}
      options={OPTIONS}
      value={choice}
    />
  );
}
