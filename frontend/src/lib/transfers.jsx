import React, { createContext, useCallback, useContext, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Check, X } from "lucide-react";
import { getAuthToken, getCookie, resolveUrl } from "@/lib/auth";
import { formatBytes } from "@/lib/format";

const TransferContext = createContext(null);

function makeId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Global upload + download transfer manager with real byte-level progress
 * (XMLHttpRequest upload.onprogress & fetch ReadableStream) and a floating
 * animated progress card.
 */
export function TransferProvider({ children }) {
  const [transfers, setTransfers] = useState([]);
  const controllersRef = useRef(new Map());

  const updateTransfer = useCallback((id, patch) => {
    setTransfers((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  }, []);

  const dismissTransfer = useCallback((id) => {
    const ctrl = controllersRef.current.get(id);
    if (ctrl) {
      ctrl.abort();
      controllersRef.current.delete(id);
    }
    setTransfers((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const scheduleAutoClear = useCallback((id, delayMs = 3400) => {
    setTimeout(() => {
      setTransfers((prev) => prev.filter((item) => item.id !== id));
    }, delayMs);
  }, []);

  const uploadFiles = useCallback(
    async (fileList, { buildUrl } = {}) => {
      const files = Array.from(fileList || []);
      if (!files.length || typeof buildUrl !== "function") {
        return { okCount: 0, results: [], aborted: false };
      }

      const id = makeId();
      const totalBytes = files.reduce((sum, f) => sum + (f.size || 0), 0);
      let aborted = false;
      let activeXhr = null;

      const abortHandle = {
        abort: () => {
          aborted = true;
          try {
            activeXhr?.abort();
          } catch {
            /* ignore */
          }
        },
      };
      controllersRef.current.set(id, abortHandle);

      setTransfers((prev) => [
        ...prev,
        {
          id,
          kind: "upload",
          title: files.length === 1 ? files[0].name : `Uploading ${files.length} files`,
          currentName: files[0].name,
          currentIndex: 1,
          totalFiles: files.length,
          loadedBytes: 0,
          totalBytes,
          pct: 0,
          status: "active",
        },
      ]);

      let completedBytes = 0;
      let okCount = 0;
      const results = [];

      try {
        for (let i = 0; i < files.length; i += 1) {
          if (aborted) break;
          const file = files[i];
          const url = resolveUrl(buildUrl(file));

          updateTransfer(id, {
            currentName: file.name,
            currentIndex: i + 1,
            pct: totalBytes > 0 ? Math.min(99, Math.round((completedBytes / totalBytes) * 100)) : Math.round((i / files.length) * 100),
          });

          const data = await new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            activeXhr = xhr;
            xhr.open("POST", url, true);
            xhr.withCredentials = true;
            xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");

            const token = getAuthToken();
            if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
            const csrf = getCookie("pn_csrf");
            if (csrf) xhr.setRequestHeader("X-CSRF-Token", csrf);

            xhr.upload.onprogress = (ev) => {
              const fileLoaded = ev.lengthComputable ? ev.loaded : 0;
              const overallLoaded = completedBytes + fileLoaded;
              const pct =
                totalBytes > 0
                  ? Math.min(99, Math.round((overallLoaded / totalBytes) * 100))
                  : Math.round(((i + (ev.lengthComputable && ev.total ? ev.loaded / ev.total : 0)) / files.length) * 100);
              updateTransfer(id, {
                loadedBytes: overallLoaded,
                pct,
              });
            };

            xhr.onload = () => {
              let parsed = {};
              try {
                parsed = JSON.parse(xhr.responseText || "{}");
              } catch {
                parsed = {};
              }
              if (xhr.status >= 200 && xhr.status < 300) {
                resolve(parsed);
              } else {
                reject(new Error(parsed.error || `Upload failed for ${file.name} (${xhr.status})`));
              }
            };
            xhr.onerror = () => reject(new Error(`Network error uploading ${file.name}`));
            xhr.onabort = () => reject(new Error("Upload cancelled"));
            xhr.send(file);
          });

          completedBytes += file.size || 0;
          okCount += 1;
          results.push(data);
          updateTransfer(id, {
            loadedBytes: completedBytes,
            pct: totalBytes > 0 ? Math.round((completedBytes / totalBytes) * 100) : Math.round(((i + 1) / files.length) * 100),
          });
        }

        controllersRef.current.delete(id);
        if (aborted) {
          setTransfers((prev) => prev.filter((item) => item.id !== id));
          return { okCount, results, aborted: true };
        }

        updateTransfer(id, {
          status: "done",
          pct: 100,
          loadedBytes: totalBytes,
          title: okCount === 1 ? files[0].name : `Uploaded ${okCount} files`,
        });
        scheduleAutoClear(id, 3000);
        return { okCount, results, aborted: false };
      } catch (err) {
        controllersRef.current.delete(id);
        if (aborted) {
          setTransfers((prev) => prev.filter((item) => item.id !== id));
          return { okCount, results, aborted: true };
        }
        updateTransfer(id, {
          status: "error",
          title: err?.message || "Upload failed",
        });
        scheduleAutoClear(id, 4500);
        throw err;
      }
    },
    [scheduleAutoClear, updateTransfer]
  );

  const downloadFile = useCallback(
    async (url, filename = "download", expectedBytes = 0) => {
      if (!url) return;
      const id = makeId();
      const ac = new AbortController();
      controllersRef.current.set(id, ac);

      setTransfers((prev) => [
        ...prev,
        {
          id,
          kind: "download",
          title: filename,
          currentName: filename,
          currentIndex: 1,
          totalFiles: 1,
          loadedBytes: 0,
          totalBytes: expectedBytes || 0,
          pct: 0,
          status: "active",
        },
      ]);

      try {
        const res = await fetch(url, {
          credentials: "include",
          signal: ac.signal,
        });
        if (!res.ok) {
          throw new Error(`Download failed (${res.status})`);
        }

        const headerLen = Number(res.headers.get("Content-Length") || 0);
        const total = headerLen || expectedBytes || 0;
        if (total) updateTransfer(id, { totalBytes: total });

        if (!res.body?.getReader) {
          const blob = await res.blob();
          const objUrl = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = objUrl;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(objUrl), 2500);
        } else {
          const reader = res.body.getReader();
          const chunks = [];
          let loaded = 0;
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) {
              chunks.push(value);
              loaded += value.byteLength;
              const pct = total > 0 ? Math.min(99, Math.round((loaded / total) * 100)) : 50;
              updateTransfer(id, { loadedBytes: loaded, pct });
            }
          }
          const blob = new Blob(chunks, {
            type: res.headers.get("Content-Type") || "application/octet-stream",
          });
          const objUrl = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = objUrl;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(objUrl), 2500);
        }

        controllersRef.current.delete(id);
        updateTransfer(id, {
          status: "done",
          pct: 100,
          loadedBytes: total || expectedBytes || 0,
        });
        scheduleAutoClear(id, 2800);
      } catch (err) {
        controllersRef.current.delete(id);
        if (err?.name === "AbortError") {
          setTransfers((prev) => prev.filter((item) => item.id !== id));
          return;
        }
        // Fallback to native link download if fetch/stream was interrupted by browser quirks
        updateTransfer(id, {
          status: "error",
          title: err?.message || `Download failed for ${filename}`,
        });
        scheduleAutoClear(id, 4000);
      }
    },
    [scheduleAutoClear, updateTransfer]
  );

  return (
    <TransferContext.Provider value={{ transfers, uploadFiles, downloadFile, dismissTransfer }}>
      {children}

      {transfers.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-5 left-3 right-3 sm:left-auto sm:right-5 sm:w-[360px] z-[65] space-y-2.5 pointer-events-none"
        >
          {transfers.map((t) => {
            const isUpload = t.kind === "upload";
            const isDone = t.status === "done";
            const isError = t.status === "error";
            return (
              <div
                key={t.id}
                className="pn-glass-alert pn-modal-in rounded-2xl p-3.5 pointer-events-auto"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      isDone
                        ? "bg-emerald-500/15 text-emerald-600 pn-check-pop"
                        : isError
                        ? "bg-red-500/15 text-red-600"
                        : "pn-neu-inset text-gray-900"
                    }`}
                  >
                    {isDone ? (
                      <Check className="w-4.5 h-4.5" strokeWidth={2.5} />
                    ) : isError ? (
                      <X className="w-4.5 h-4.5" />
                    ) : isUpload ? (
                      <ArrowUp className="w-4 h-4 pn-anim-upload" />
                    ) : (
                      <ArrowDown className="w-4 h-4 pn-anim-download" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13.5px] font-semibold text-gray-900 truncate">
                        {t.title}
                      </span>
                      <span className="text-[12px] font-semibold text-gray-600 tabular-nums shrink-0">
                        {isDone ? "Done" : isError ? "Failed" : `${t.pct}%`}
                      </span>
                    </div>
                    <div className="text-[11.5px] text-gray-500 truncate mt-0.5">
                      {isDone
                        ? t.totalBytes > 0
                          ? formatBytes(t.totalBytes)
                          : "Completed"
                        : isError
                        ? "Tap × to dismiss"
                        : `${t.totalFiles > 1 ? `File ${t.currentIndex}/${t.totalFiles} · ${t.currentName} · ` : ""}${formatBytes(t.loadedBytes)}${t.totalBytes > 0 ? ` / ${formatBytes(t.totalBytes)}` : ""}`}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => dismissTransfer(t.id)}
                    aria-label={t.status === "active" ? "Cancel transfer" : "Dismiss"}
                    className="p-1.5 rounded-full text-gray-400 hover:text-gray-800 hover:bg-gray-200/60 cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {!isError && (
                  <div className="pn-neu-inset mt-2.5 h-2 rounded-full overflow-hidden p-[1px]">
                    <div
                      style={{ width: `${Math.max(isDone ? 100 : 4, t.pct)}%` }}
                      className={`h-full rounded-full transition-all duration-200 ${
                        isDone
                          ? "bg-emerald-500"
                          : "bg-[#111827] pn-progress-shimmer"
                      }`}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </TransferContext.Provider>
  );
}

export function useTransfers() {
  const ctx = useContext(TransferContext);
  if (!ctx) {
    throw new Error("useTransfers must be used inside TransferProvider");
  }
  return ctx;
}
