import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Check, Copy, Share, Smartphone, X } from "lucide-react";

const PwaContext = createContext(null);
const INSTALLED_KEY = "pn_pwa_installed";

function detectStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.matchMedia?.("(display-mode: minimal-ui)").matches ||
    window.matchMedia?.("(display-mode: fullscreen)").matches ||
    window.matchMedia?.("(display-mode: window-controls-overlay)").matches ||
    window.navigator.standalone === true ||
    document.referrer?.startsWith("android-app://")
  );
}

function readInstalledFlag() {
  if (detectStandalone()) return true;
  try {
    return localStorage.getItem(INSTALLED_KEY) === "1";
  } catch {
    return false;
  }
}

export function PwaProvider({ children }) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(readInstalledFlag);
  const [guideOpen, setGuideOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState("");

  useEffect(() => {
    if (detectStandalone()) {
      try {
        localStorage.setItem(INSTALLED_KEY, "1");
      } catch {
        /* ignore */
      }
    }

    const onBeforeInstall = (e) => {
      e.preventDefault();
      // Once the app has been installed/downloaded, the install option
      // stays removed everywhere. Browsers can re-fire beforeinstallprompt
      // in a still-open tab (e.g. home-screen shortcuts), so never clear
      // the installed flag here — that previously made the Install buttons
      // reappear after installation.
      if (readInstalledFlag()) {
        setDeferredPrompt(null);
        setIsStandalone(true);
        return;
      }
      setDeferredPrompt(e);
    };
    const onInstalled = () => {
      setDeferredPrompt(null);
      try {
        localStorage.setItem(INSTALLED_KEY, "1");
      } catch {
        /* ignore */
      }
      setIsStandalone(true);
      setGuideOpen(false);
    };

    const queries = [
      window.matchMedia?.("(display-mode: standalone)"),
      window.matchMedia?.("(display-mode: minimal-ui)"),
      window.matchMedia?.("(display-mode: fullscreen)"),
      window.matchMedia?.("(display-mode: window-controls-overlay)"),
    ].filter(Boolean);

    const onDisplayChange = () => {
      if (detectStandalone()) {
        try {
          localStorage.setItem(INSTALLED_KEY, "1");
        } catch {
          /* ignore */
        }
        setIsStandalone(true);
      } else {
        setIsStandalone(readInstalledFlag());
      }
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    for (const mq of queries) {
      mq.addEventListener?.("change", onDisplayChange);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
      for (const mq of queries) {
        mq.removeEventListener?.("change", onDisplayChange);
      }
    };
  }, []);

  const promptInstall = useCallback(async () => {
    // Already installed/downloaded: no install prompt, no guide.
    if (isStandalone || readInstalledFlag()) {
      setIsStandalone(true);
      setGuideOpen(false);
      return "already-installed";
    }
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice?.outcome === "accepted") {
          setDeferredPrompt(null);
          try {
            localStorage.setItem(INSTALLED_KEY, "1");
          } catch {
            /* ignore */
          }
          setIsStandalone(true);
          return "accepted";
        }
        return "dismissed";
      } catch {
        setGuideOpen(true);
        return "guide";
      }
    }
    setGuideOpen(true);
    return "guide";
  }, [deferredPrompt, isStandalone]);

  const markInstalled = useCallback(() => {
    try {
      localStorage.setItem(INSTALLED_KEY, "1");
    } catch {
      /* ignore */
    }
    setIsStandalone(true);
    setGuideOpen(false);
  }, []);

  const isIos =
    typeof navigator !== "undefined" && /iPad|iPhone|iPod/i.test(navigator.userAgent);
  const isSecure = typeof window !== "undefined" && window.isSecureContext;
  const originUrl = typeof window !== "undefined" ? window.location.origin : "";
  const portPart = typeof window !== "undefined" && window.location.port ? `:${window.location.port}` : "";
  const localLoopbackUrl = `http://127.0.0.1${portPart}`;
  const chromeFlagUrl = "chrome://flags/#unsafely-treat-insecure-origin-as-secure";

  const copyText = (key, text) => {
    const markCopied = () => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? "" : prev)), 2000);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(markCopied).catch(() => {});
      return;
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      markCopied();
    } catch {
      /* ignore copy failure */
    }
  };

  return (
    <PwaContext.Provider
      value={{
        canNativeInstall: Boolean(deferredPrompt) && !isStandalone,
        isStandalone,
        promptInstall,
      }}
    >
      {children}

      {guideOpen && !isStandalone && (
        <div
          onClick={() => setGuideOpen(false)}
          className="pn-dialog-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="pn-glass-dialog pn-modal-in rounded-3xl max-w-md w-full p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/icons/icon.svg?v=2"
                  alt="PocketNode"
                  className="w-11 h-11 rounded-2xl shadow-xs shrink-0"
                />
                <div>
                  <h3 className="text-[16.5px] font-bold text-[#111827]">Install PocketNode</h3>
                  <p className="text-[12.5px] text-gray-500">Add as a standalone app on your device</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="p-1.5 rounded-xl text-gray-400 hover:bg-gray-100 hover:text-gray-700 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIos ? (
              <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-4 space-y-2 text-[13px] text-slate-700">
                <div className="font-semibold text-[#111827] flex items-center gap-2">
                  <Share className="w-4 h-4 text-gray-800" />
                  <span>iPhone / iPad (Safari)</span>
                </div>
                <p>1. Tap the <strong>Share</strong> button in Safari&apos;s toolbar.</p>
                <p>2. Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</p>
              </div>
            ) : (
              <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-4 space-y-2.5 text-[13px] text-slate-700">
                <div className="font-semibold text-[#111827] flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-gray-800" />
                  <span>Android / Desktop Browser</span>
                </div>
                {isSecure ? (
                  <>
                    <p>1. Open your browser menu or the address-bar install icon.</p>
                    <p>2. Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</p>
                  </>
                ) : (
                  <div className="space-y-2.5">
                    <p>
                      You are on plain HTTP (<code className="font-mono text-[12px]">{originUrl}</code>). To install as a full standalone app over your local IP:
                    </p>
                    <div className="rounded-xl bg-white border border-slate-200 p-2.5 space-y-1.5 text-[12px]">
                      <div className="font-semibold text-[#111827]">Option A — Same phone (Termux)</div>
                      <p className="text-slate-600">
                        Open <code className="font-mono">{localLoopbackUrl}</code> in Chrome and tap <strong>Install App</strong> directly.
                      </p>
                    </div>
                    <div className="rounded-xl bg-white border border-slate-200 p-2.5 space-y-2 text-[12px]">
                      <div className="font-semibold text-[#111827]">Option B — Other devices on Wi-Fi (Chrome)</div>
                      <p className="text-slate-600">
                        1. Open <code className="font-mono break-all">{chromeFlagUrl}</code>, set it to <strong>Enabled</strong>, paste this URL, tap <strong>Relaunch</strong>, then tap <strong>Install App</strong>:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => copyText("flag", chromeFlagUrl)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium cursor-pointer"
                        >
                          {copiedKey === "flag" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedKey === "flag" ? "Copied Flag" : "Copy Chrome Flag"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => copyText("origin", originUrl)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#111827] hover:bg-[#1F2937] text-white font-medium cursor-pointer"
                        >
                          {copiedKey === "origin" ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedKey === "origin" ? "Copied URL" : `Copy ${originUrl}`}</span>
                        </button>
                      </div>
                      <p className="text-slate-600">
                        2. Or open Chrome menu (<strong>⋮</strong>) → <strong>Add to Home screen</strong> for a quick shortcut.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={markInstalled}
                className="flex-1 h-11 rounded-xl border border-gray-300 hover:bg-gray-100 text-gray-800 text-[13.5px] font-semibold cursor-pointer"
              >
                Already Installed
              </button>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="flex-1 h-11 rounded-xl bg-[#111827] hover:bg-[#1F2937] text-white text-[14px] font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </PwaContext.Provider>
  );
}

export function usePwa() {
  const ctx = useContext(PwaContext);
  if (!ctx) throw new Error("usePwa must be used within PwaProvider");
  return ctx;
}
