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
        className="w-full rounded-t-[22px] border-t border-gray-200 bg-white/95 backdrop-blur-xl shadow-[0_-8px_30px_rgba(17,24,39,0.08)] px-2 pt-2 pb-1.5 grid gap-1"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.id || item.path}
              to={item.path}
              className={({ isActive }) =>
                `min-h-[64px] flex flex-col items-center justify-center gap-1 py-1.5 px-1.5 cursor-pointer transition-all duration-200 active:scale-[0.97] ${
                  isActive ? "text-gray-900" : "text-gray-500 active:text-gray-900"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {/* Active indicator pill: clean neutral capsule on white bar */}
                  <span
                    className={`pn-active-pill w-[68px] max-w-full h-9 rounded-[9999px] flex items-center justify-center transition-colors duration-200 ${
                      isActive
                        ? "pn-pill-active bg-gray-100 border border-gray-200/90 shadow-xs"
                        : "bg-transparent"
                    }`}
                  >
                    <Icon
                      className={`w-6 h-6 shrink-0 transition-transform duration-200 ${
                        isActive ? "scale-110" : "scale-100"
                      }`}
                      strokeWidth={isActive ? 2.25 : 1.9}
                    />
                  </span>
                  <span
                    className={`max-w-full truncate px-1 text-[11.5px] leading-4 tracking-tight transition-all duration-200 ${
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
