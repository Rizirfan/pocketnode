import React from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "@/lib/theme";

const OPTIONS = [
  { id: "system", label: "Default", icon: Monitor },
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
];

/**
 * Appearance picker shared by Cloud Drive Settings and Admin Settings.
 * The choice is saved to the signed-in account in the DB (via ThemeProvider)
 * so a user's/admin's theme follows them across devices. Shown on all
 * viewports, including mobile.
 */
export function ThemeSelector() {
  const { mode: themeMode, resolved: resolvedTheme, setMode: setThemeMode } = useTheme();
  return (
    <div className="pn-neu-card rounded-2xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="text-[15px] font-semibold text-gray-900">Appearance</div>
          <div className="text-[13px] text-gray-500">
            {themeMode === "system"
              ? `Following device (${resolvedTheme === "dark" ? "Dark" : "Light"})`
              : "Choose app appearance"}
          </div>
        </div>
        <div className="pn-neu-inset flex p-1 rounded-lg gap-1 shrink-0" role="radiogroup" aria-label="Appearance theme">
          {OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = themeMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setThemeMode(opt.id)}
                className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-md text-[13px] font-medium cursor-pointer transition-all ${
                  active
                    ? "pn-seg-active bg-white shadow-sm text-gray-900"
                    : "text-gray-500 hover:text-gray-800"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
