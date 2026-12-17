import React, { createContext, useCallback, useContext, useRef, useState } from "react";

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState({ visible: false, message: "", type: "info" });
  const timerRef = useRef(null);

  const showToast = useCallback((message, type = "info", duration = 3000) => {
    setToast({ visible: true, message, type });
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setToast((prev) => ({ ...prev, visible: false }));
    }, duration);
  }, []);

  const dotColor =
    toast.type === "error"
      ? "bg-red-500 ring-4 ring-red-500/15"
      : toast.type === "success"
      ? "bg-[#16A34A] ring-4 ring-emerald-500/15"
      : "bg-gray-500 ring-4 ring-gray-500/15";

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className={`fixed bottom-24 lg:bottom-5 right-4 sm:right-5 left-4 sm:left-auto z-[70] transition-all duration-300 pointer-events-none ${
          toast.visible ? "translate-y-0 opacity-100" : "translate-y-24 opacity-0"
        }`}
      >
        <div className="pn-glass-alert text-[13.5px] font-medium px-4 py-3 rounded-2xl flex items-center gap-3">
          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${dotColor}`} />
          <span>{toast.message}</span>
        </div>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return { showToast: () => {} };
  }
  return ctx;
}
