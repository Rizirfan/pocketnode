import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

/**
 * Appearance theming: mode is "system" (follow OS, labelled Default),
 * "light", or "dark". The resolved mode toggles `.dark` on <html>;
 * component-level colors are handled by the `.dark` overrides in index.css,
 * shell-level surfaces (page/sidebar) use the tokens below.
 *
 * Combined Google + Apple system: Google structure (canvas + white grouped
 * surface, blue accent #1A73E8, pill search) finished with Apple tokens
 * (system type stack, grouped surfaces, hairlines, soft neutral shadows,
 * pure-black dark canvas with #1C1C1E grouped surfaces and system blue).
 */
export const THEME_MODE_KEY = "pn-theme-mode";
export const THEME_MODES = ["system", "light", "dark"];

export const DRIVE_THEME = {
  id: "cloud",
  ink: "#1F2937",
  accent: "#1A73E8",
  accentHover: "#1557B0",
  accentSoft: "#E8F0FE",
  pageBg: "#F8FAFD",
  sidebarBg: "#F8FAFD",
  headerBg: "#F8FAFD",
  cardBg: "#FFFFFF",
  searchBg: "#EDF2FA",
  avatarBg: "#1A73E8",
  borderSubtle: "#E5E7EB",
};

/** iOS-style dark palette: pure-black canvas, #1C1C1E grouped surfaces. */
export const DARK_THEME = {
  id: "cloud-dark",
  ink: "#F5F5F7",
  accent: "#0A84FF",
  accentHover: "#409CFF",
  accentSoft: "rgba(10, 132, 255, 0.18)",
  pageBg: "#000000",
  sidebarBg: "#1C1C1E",
  headerBg: "#000000",
  cardBg: "#1C1C1E",
  searchBg: "#2C2C2E",
  avatarBg: "#0A84FF",
  borderSubtle: "#38383A",
};

export const APP_THEMES = {
  cloud: DRIVE_THEME,
  admin: DRIVE_THEME,
};

export function themeForMode(resolved, kind = "cloud") {
  if (resolved === "dark") return DARK_THEME;
  return APP_THEMES[kind] || DRIVE_THEME;
}

function readStoredMode() {
  try {
    const v = localStorage.getItem(THEME_MODE_KEY);
    return THEME_MODES.includes(v) ? v : "system";
  } catch {
    return "system";
  }
}

function systemPrefersDark() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches;
}

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [mode, setModeState] = useState(readStoredMode);
  const [systemDark, setSystemDark] = useState(systemPrefersDark);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e) => setSystemDark(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  const resolved = mode === "system" ? (systemDark ? "dark" : "light") : mode;

  useEffect(() => {
    document.documentElement.classList.toggle("dark", resolved === "dark");
    document.documentElement.style.colorScheme = resolved;
  }, [resolved]);

  const setMode = useCallback((next) => {
    if (!THEME_MODES.includes(next)) return;
    try {
      localStorage.setItem(THEME_MODE_KEY, next);
    } catch {
      /* storage unavailable (private mode) — state still applies for the session */
    }
    setModeState(next);
  }, []);

  const value = useMemo(() => ({ mode, resolved, setMode }), [mode, resolved, setMode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (ctx) return ctx;
  // Fail-safe: never crash the tree if a page is ever rendered without the
  // provider (e.g. during a refactor). Resolve statically from storage/OS
  // and make setMode persist + toggle the class even without provider state.
  const mode = readStoredMode();
  const resolved = mode === "system" ? (systemPrefersDark() ? "dark" : "light") : mode;
  const setMode = (next) => {
    if (!THEME_MODES.includes(next)) return;
    try {
      localStorage.setItem(THEME_MODE_KEY, next);
    } catch {
      /* ignore */
    }
    const dark = next === "dark" || (next === "system" && systemPrefersDark());
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
  };
  return { mode, resolved, setMode };
}
