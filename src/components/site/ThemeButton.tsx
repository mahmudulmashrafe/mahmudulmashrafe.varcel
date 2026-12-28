"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { applyTheme, readTheme, subscribeTheme } from "@/lib/theme";

export function ThemeButton() {
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => "light" as const);
  const dark = theme === "dark";
  return (
    <button type="button" className="icon-button" onClick={() => applyTheme(dark ? "light" : "dark")} aria-label={dark ? "Switch to day" : "Switch to night"} title={dark ? "Day" : "Night"}>
      {dark ? <Sun size={20} aria-hidden /> : <Moon size={20} aria-hidden />}
    </button>
  );
}
