"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { ThemeMode } from "@/types/kokomi";

const WORKSPACE_STORAGE_KEY = "kokomi.workspace.v2";
const THEME_EVENT = "kokomi-theme-change";

function readStoredThemeMode(): ThemeMode {
  if (typeof window === "undefined") return "light";
  try {
    const raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return "light";
    const parsed = JSON.parse(raw) as { settings?: { theme?: unknown } };
    const theme = parsed?.settings?.theme;
    if (theme === "light" || theme === "dark" || theme === "system") {
      return theme;
    }
  } catch {
    // Keep default theme when storage is blocked or malformed.
  }
  return "light";
}

function readResolvedDark(): boolean {
  if (typeof window === "undefined") return false;
  const mode = readStoredThemeMode();
  return (
    mode === "dark" ||
    (mode === "system" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches)
  );
}

function writeStoredThemeMode(mode: ThemeMode) {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    const prevSettings =
      parsed && typeof parsed.settings === "object" && parsed.settings !== null
        ? (parsed.settings as Record<string, unknown>)
        : {};
    const next = {
      ...parsed,
      settings: {
        ...prevSettings,
        theme: mode,
      },
    };
    window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(THEME_EVENT));
  } catch {
    // Still apply theme to the active document when localStorage is unavailable.
  }
}

function subscribeTheme(listener: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key === WORKSPACE_STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(THEME_EVENT, listener);
  media.addEventListener("change", listener);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(THEME_EVENT, listener);
    media.removeEventListener("change", listener);
  };
}

export function useKokomiTheme() {
  const mode = useSyncExternalStore(
    subscribeTheme,
    readStoredThemeMode,
    () => "light" as ThemeMode
  );
  const isDark = useSyncExternalStore(
    subscribeTheme,
    readResolvedDark,
    () => false
  );

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);

  const setTheme = (next: ThemeMode) => {
    writeStoredThemeMode(next);
    const shouldBeDark =
      next === "dark" ||
      (next === "system" &&
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", shouldBeDark);
  };

  const toggleTheme = () => {
    setTheme(isDark ? "light" : "dark");
  };

  return { mode, isDark, setTheme, toggleTheme };
}
