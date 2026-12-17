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
      className="pn-bar-surface lg:hidden relative shrink-0 z-30 border-t border-gray-200/80"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <div
        className="pn-bar-surface w-full px-1.5 pt-1.5 pb-1 grid gap-0.5"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.id || item.path}
              to={item.path}
              className={({ isActive }) =>
                `min-h-[56px] flex flex-col items-center justify-center gap-1 py-1 px-1 cursor-pointer transition-all duration-200 active:scale-[0.97] ${
                  isActive ? "text-[#111827]" : "text-gray-500 active:text-[#111827]"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {/* Active indicator pill: soft raised monochrome neumorphic capsule */}
                  <span
                    className={`pn-active-pill w-14 max-w-full h-8 rounded-[9999px] flex items-center justify-center transition-colors duration-200 ${
                      isActive
                        ? "pn-pill-active pn-neu-pill"
                        : "bg-transparent"
                    }`}
                  >
                    <Icon
                      className={`w-[21px] h-[21px] shrink-0 transition-transform duration-200 ${
                        isActive ? "scale-105" : "scale-100"
                      }`}
                      strokeWidth={isActive ? 2.25 : 1.85}
                    />
                  </span>
                  <span
                    className={`max-w-full truncate px-0.5 text-[11px] leading-3.5 tracking-tight transition-all duration-200 ${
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
