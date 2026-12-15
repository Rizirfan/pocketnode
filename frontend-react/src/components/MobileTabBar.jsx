import React from "react";
import { NavLink } from "react-router-dom";

/**
 * Mobile bottom navigation (mobile only):
 *  - docked edge-to-edge bar with softly rounded top corners and a
 *    hairline top border (safe-area aware), translucent blur surface,
 *  - ACTIVE INDICATOR PILL: a soft, light-blue horizontal capsule
 *    (border-radius: 9999px) wraps exclusively around the active tab's
 *    icon — immediately signalling the selected tab without cluttering
 *    the bar. The label sits below the pill, outside it, in tiny type;
 *    inactive pills are transparent (same box, so nothing shifts).
 *
 * `items`: [{ id, label, icon, path }] destinations.
 */
export function MobileTabBar({ items = [], ariaLabel = "Mobile Navigation" }) {
  return (
    <nav
      aria-label={ariaLabel}
      className="lg:hidden relative shrink-0 z-30"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <div
        className="w-full rounded-t-[20px] border-t border-gray-200/80 bg-white/85 backdrop-blur-xl shadow-[0_-8px_30px_rgba(17,24,39,0.08)] px-2 pt-1.5 pb-1 grid gap-1"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.id || item.path}
              to={item.path}
              className={({ isActive }) =>
                `min-h-[52px] flex flex-col items-center justify-center gap-0.5 py-1 px-1 cursor-pointer transition-all duration-200 active:scale-[0.97] ${
                  isActive ? "text-[#1A73E8]" : "text-gray-500 active:text-gray-900"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {/* Active indicator pill: soft light-blue horizontal capsule
                      (9999px radius) around the icon only */}
                  <span
                    className={`pn-active-pill w-16 max-w-full h-8 rounded-[9999px] flex items-center justify-center transition-colors duration-200 ${
                      isActive ? "pn-pill-active bg-[#E8F0FE]" : "bg-transparent"
                    }`}
                  >
                    <Icon
                      className={`w-5 h-5 shrink-0 transition-transform duration-200 ${
                        isActive ? "scale-110" : "scale-100"
                      }`}
                      strokeWidth={isActive ? 2.2 : 1.9}
                    />
                  </span>
                  <span
                    className={`max-w-full truncate px-1 text-[10px] leading-3 tracking-tight transition-all duration-200 ${
                      isActive ? "font-semibold translate-y-0 opacity-100" : "font-medium"
                    }`}
                  >
                    {item.label}
                  </span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
