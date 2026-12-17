import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

const TOKEN_KEY = "pn_token";
const BACKEND_KEY = "pn_backend_url";

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY) || "";
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

const DISCOVERED_KEY = "pn_discovered_backend";
const NON_TUNNEL_HOSTS = new Set(["admin.localhost.run", "www.localhost.run"]);

function isValidDiscoveredUrl(url) {
  if (typeof url !== "string" || !/^https?:\/\//i.test(url.trim())) return false;
  try {
    const host = new URL(url.trim()).hostname.toLowerCase();
    return Boolean(host) && !NON_TUNNEL_HOSTS.has(host);
  } catch {
    return false;
  }
}

function readDiscoveredBackend() {
  try {
    const raw = JSON.parse(localStorage.getItem(DISCOVERED_KEY) || "null");
    if (raw && isValidDiscoveredUrl(raw.url)) {
      return { url: raw.url.trim().replace(/\/+$/, ""), ts: Number(raw.ts) || 0 };
    }
  } catch {
    /* ignore malformed cache */
  }
  return null;
}

export function getBackendBase() {
  const saved = (localStorage.getItem(BACKEND_KEY) || "").trim().replace(/\/+$/, "");
  if (saved) return saved;
  const cfg = typeof window !== "undefined" ? window.POCKETNODE_CONFIG : null;
  const configured = (cfg?.BACKEND_URL || "").trim().replace(/\/+$/, "");
  if (configured) return configured;
  // Last resort: backend URL discovered from the public Gist (see below).
  return readDiscoveredBackend()?.url || "";
}

/**
 * Resolve the active backend from the public discovery Gist
 * (pocketnode.json: { backend_url, updated_at } — published by
 * backend/discovery.py whenever the tunnel URL changes).
 * This is what lets a publicly hosted frontend (e.g. Render) find a
 * local server that is only reachable through its tunnel: start the
 * server + supervisor, and the page picks up the fresh URL on load.
 * Manual backend URL (Server dialog) and baked BACKEND_URL config win.
 */
export async function resolveDiscoveryBackend() {
  // ?backend=<url> deep link (printed by the supervisor banner): wins over
  // everything and is saved as the manual backend override.
  try {
    const param = (new URLSearchParams(window.location.search).get("backend") || "")
      .trim()
      .replace(/\/+$/, "");
    if (/^https?:\/\//i.test(param)) {
      try {
        localStorage.setItem(BACKEND_KEY, param);
      } catch {
        /* storage unavailable */
      }
      return param;
    }
  } catch {
    /* no URL search available */
  }
  const saved = (localStorage.getItem(BACKEND_KEY) || "").trim();
  if (saved) return saved;
  const cfg = typeof window !== "undefined" ? window.POCKETNODE_CONFIG : null;
  const configured = (cfg?.BACKEND_URL || "").trim();
  if (configured) return configured;

  const cached = readDiscoveredBackend();
  let gistParam = "";
  try {
    gistParam = (new URLSearchParams(window.location.search).get("gist") || "").trim();
  } catch {
    /* ignore */
  }
  const gistId = gistParam || (cfg?.DISCOVERY_GIST_ID || "").trim();
  if (!gistId) return cached?.url || "";

  const saveAndNotify = (url) => {
    try {
      localStorage.setItem(DISCOVERED_KEY, JSON.stringify({ url, ts: Date.now() }));
    } catch {
      /* storage unavailable */
    }
    if (cached?.url !== url && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("pn:backend-updated", { detail: url }));
    }
    return url;
  };

  const fetchFreshGistUrl = async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, {
        cache: "no-store",
        headers: { Accept: "application/vnd.github+json" },
        signal: controller.signal,
      });
      if (res.ok) {
        const data = await res.json();
        const content = data?.files?.["pocketnode.json"]?.content;
        if (content) {
          const parsed = JSON.parse(content);
          const url = String(parsed?.backend_url || "").trim().replace(/\/+$/, "");
          if (isValidDiscoveredUrl(url)) return saveAndNotify(url);
        }
      }
      // Fallback to raw gist URL if GitHub API rate-limits unauthenticated visitors.
      const rawRes = await fetch(
        `https://gist.githubusercontent.com/raw/${encodeURIComponent(gistId)}/pocketnode.json?t=${Date.now()}`,
        { cache: "no-store", signal: controller.signal },
      );
      if (!rawRes.ok) return "";
      const rawParsed = await rawRes.json();
      const rawUrl = String(rawParsed?.backend_url || "").trim().replace(/\/+$/, "");
      if (!isValidDiscoveredUrl(rawUrl)) return "";
      return saveAndNotify(rawUrl);
    } catch {
      return "";
    } finally {
      clearTimeout(timer);
    }
  };

  if (cached?.url) {
    // Render immediately using the cached URL and revalidate Gist in the background.
    fetchFreshGistUrl();
    return cached.url;
  }

  return (await fetchFreshGistUrl()) || "";
}

export function getCookie(name) {
  const prefix = `${name}=`;
  const parts = document.cookie.split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return "";
}

export function resolveUrl(path) {
  const base = getBackendBase();
  if (!base) return path;
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

export function mediaUrl(relPath, { download = false } = {}) {
  const encoded = relPath
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
  const params = new URLSearchParams();
  if (download) params.set("download", "1");
  const token = getAuthToken();
  if (token) {
    params.set("token", token);
  }
  const qs = params.toString();
  return resolveUrl(`/media/${encoded}${qs ? `?${qs}` : ""}`);
}

export function thumbUrl(relPath, width = 480, modified = 0) {
  const encoded = relPath
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
  const params = new URLSearchParams({
    w: String(width),
    v: String(modified || 0),
  });
  const token = getAuthToken();
  if (token) {
    params.set("token", token);
  }
  return resolveUrl(`/thumb/${encoded}?${params.toString()}`);
}

export async function apiFetch(path, options = {}) {
  const token = getAuthToken();
  const headers = { ...(options.headers || {}) };
  const isBinaryBody =
    options.body instanceof Blob ||
    options.body instanceof ArrayBuffer ||
    ArrayBuffer.isView(options.body);

  if (options.body && typeof options.body === "string" && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  } else if (!isBinaryBody && options.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  if (token && !headers["Authorization"]) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const method = (options.method || "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    const csrf = getCookie("pn_csrf");
    if (csrf && !headers["X-CSRF-Token"]) {
      headers["X-CSRF-Token"] = csrf;
    }
  }

  const url = resolveUrl(path);
  return fetch(url, {
    ...options,
    headers,
    credentials: "include",
  });
}

export async function apiJson(path, options = {}) {
  const res = await apiFetch(path, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

const DEFAULT_POLICY = {
  read: true,
  write: true,
  update: true,
};

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [state, setState] = useState({
    loading: true,
    serverOnline: null,
    authenticated: false,
    user: null,
    role: null,
    allowRegistration: false,
    policy: DEFAULT_POLICY,
    cloudPolicy: { read: true, write: true, update: true },
    theme: "system",
  });

  const refresh = useCallback(async () => {
    try {
      const data = await apiJson("/api/auth/me");
      setState({
        loading: false,
        serverOnline: true,
        authenticated: Boolean(data.authenticated),
        user: data.user || null,
        role: data.role || null,
        allowRegistration: Boolean(data.allow_registration),
        policy: data.policy || DEFAULT_POLICY,
        cloudPolicy: data.cloud_policy || { read: true, write: true, update: true },
        theme: data.theme || "system",
      });
      return data;
    } catch {
      setState({
        loading: false,
        serverOnline: false,
        authenticated: false,
        user: null,
        role: null,
        allowRegistration: false,
        policy: DEFAULT_POLICY,
        cloudPolicy: { read: true, write: true, update: true },
        theme: "system",
      });
      return null;
    }
  }, []);

  useEffect(() => {
    refresh();
    const onBackendUpdated = () => refresh();
    window.addEventListener("pn:backend-updated", onBackendUpdated);
    return () => window.removeEventListener("pn:backend-updated", onBackendUpdated);
  }, [refresh]);

  const login = useCallback(
    async (username, password) => {
      const data = await apiJson("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      if (data.token) {
        setAuthToken(data.token);
      }
      await refresh();
      return data;
    },
    [refresh]
  );

  const register = useCallback(
    async (username, password, confirmPassword) => {
      const data = await apiJson("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          username,
          password,
          confirm_password: confirmPassword,
        }),
      });
      if (data.token) {
        setAuthToken(data.token);
      }
      await refresh();
      return data;
    },
    [refresh]
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST", body: "{}" });
    } catch {
      // ignore network errors on logout
    }
    setAuthToken(null);
    setState((prev) => ({
      ...prev,
      authenticated: false,
      user: null,
      role: null,
      policy: DEFAULT_POLICY,
    }));
  }, []);

  return (
    <AuthContext.Provider
      value={{
        ...state,
        isAdmin: state.role === "admin",
        login,
        register,
        logout,
        refresh,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
