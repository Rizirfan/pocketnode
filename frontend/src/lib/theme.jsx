import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { apiFetch, useAuth } from "@/lib/auth";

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
  accent: "#111827",
  accentHover: "#1F2937",
  accentSoft: "#E5E7EB",
  pageBg: "#EFF3F8",
  sidebarBg: "rgba(255, 255, 255, 0.72)",
  headerBg: "transparent",
  cardBg: "#FFFFFF",
  searchBg: "#E8EEF7",
  avatarBg: "#111827",
  borderSubtle: "#E5E7EB",
};

/** iOS-style dark palette: pure-black canvas, #1C1C1E grouped surfaces, monochrome accents. */
export const DARK_THEME = {
  id: "cloud-dark",
  ink: "#F5F5F7",
  accent: "#F5F5F7",
  accentHover: "#FFFFFF",
  accentSoft: "rgba(255, 255, 255, 0.14)",
  pageBg: "#000000",
  sidebarBg: "#1C1C1E",
  headerBg: "#000000",
  cardBg: "#1C1C1E",
  searchBg: "#2C2C2E",
  avatarBg: "#3A3A3C",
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

function syncThemeDocument(resolved) {
  if (typeof document === "undefined") return;
  const isDark = resolved === "dark";
  document.documentElement.classList.toggle("dark", isDark);
  document.documentElement.style.colorScheme = resolved;
  document.documentElement.style.backgroundColor = isDark ? "#000000" : "#FFFFFF";
  if (document.body) {
    document.body.style.backgroundColor = isDark ? "#000000" : "#FFFFFF";
  }
  const tc = document.querySelector('meta[name="theme-color"]');
  if (tc) tc.setAttribute("content", isDark ? "#000000" : "#FFFFFF");
  const cs = document.querySelector('meta[name="color-scheme"]');
  if (cs) cs.setAttribute("content", isDark ? "dark" : "light");
  const sb = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
  if (sb) sb.setAttribute("content", isDark ? "black" : "default");
}

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [mode, setModeState] = useState(readStoredMode);
  const [systemDark, setSystemDark] = useState(systemPrefersDark);
  // The signed-in account's DB-saved theme (user or admin). ThemeProvider is
  // mounted inside AuthProvider so the saved theme can be applied per account
  // and new choices saved back via POST /api/auth/theme.
  const { user, theme: serverTheme } = useAuth();
  const syncedUserRef = useRef(null);
  const syncedThemeRef = useRef(null);

  const applyMode = useCallback((next) => {
    if (!THEME_MODES.includes(next)) return;
    try {
      localStorage.setItem(THEME_MODE_KEY, next);
    } catch {
      /* storage unavailable (private mode) — state still applies for the session */
    }
    setModeState(next);
  }, []);

  useEffect(() => {
    if (!user) {
      syncedUserRef.current = null;
      syncedThemeRef.current = null;
      return;
    }
    const incoming = THEME_MODES.includes(serverTheme) ? serverTheme : null;
    if (!incoming) return;
    if (syncedUserRef.current !== user || syncedThemeRef.current !== incoming) {
      syncedUserRef.current = user;
      syncedThemeRef.current = incoming;
      applyMode(incoming);
    }
  }, [user, serverTheme, applyMode]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e) => setSystemDark(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => {
      mq.removeEventListener?.("change", onChange);
    };
  }, []);

  // The chosen theme applies on every viewport, mobile included.
  const resolved = mode === "system" ? (systemDark ? "dark" : "light") : mode;

  useEffect(() => {
    syncThemeDocument(resolved);
  }, [resolved]);

  const setMode = useCallback(
    (next) => {
      if (!THEME_MODES.includes(next)) return;
      applyMode(next);
      syncedThemeRef.current = next;
      // Persist to the account in the DB (best-effort): the choice then
      // follows the user/admin across devices. Guests keep the local copy.
      if (user) {
        apiFetch("/api/auth/theme", {
          method: "POST",
          body: JSON.stringify({ theme: next }),
        }).catch(() => {});
      }
    },
    [applyMode, user]
  );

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
    syncThemeDocument(dark ? "dark" : "light");
  };
  return { mode, resolved, setMode };
}
