import React, { useEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { Download, HelpCircle, Menu, Search, X } from "lucide-react";
import { CloudLogo } from "@/components/BrandLogo";
import { ProfileDropdown } from "@/components/TopBarControls";
import { formatStorageGb } from "@/lib/format";
import { usePwa } from "@/lib/pwa";
import { DRIVE_THEME } from "@/lib/theme";

export function AppShell({
  theme = DRIVE_THEME,
  onBrandClick,
  navItems = [],
  activeNav,
  onSelectNav,
  secondaryLinks = [],
  storage,
  searchQuery = "",
  onSearchChange,
  searchPlaceholder = "Search in PocketNode",
  sidebarOpen,
  setSidebarOpen,
  serverInfo = null,
  bottomBar = null,
  children,
}) {
  const { isStandalone, promptInstall } = usePwa();
  const [helpOpen, setHelpOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const storagePct = storage?.total_bytes
    ? Math.min(100, Math.round((storage.used_bytes / storage.total_bytes) * 100))
    : 0;

  // Minimal page transition: fade + gentle rise on route change.
  // Toggles a class (no remount) so component state/scroll survive.
  const mainRef = useRef(null);
  const { pathname } = useLocation();
  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    el.classList.remove("pn-page-in");
    void el.offsetWidth; // restart the animation
    el.classList.add("pn-page-in");
  }, [pathname]);


  return (
    <div
      style={{ backgroundColor: theme.pageBg }}
      className="pn-app-canvas text-[#1F2937] h-dvh flex w-full overflow-hidden overscroll-none"
    >
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-gray-900/35 z-40 lg:hidden"
        />
      )}

      {/* ==================== LEFT SIDEBAR (Google Drive Style) ==================== */}
      <aside
        style={{
          backgroundColor: theme.sidebarBg,
          paddingTop: "env(safe-area-inset-top, 0px)",
          paddingBottom: "env(safe-area-inset-bottom, 0px)",
        }}
        className={`pn-neu-card lg:pn-glass fixed inset-y-0 left-0 z-50 w-[260px] max-w-[82vw] rounded-r-3xl lg:rounded-none flex flex-col justify-between transition-transform duration-200 ease-out lg:static lg:h-full lg:translate-x-0 shrink-0 ${
          sidebarOpen ? "translate-x-0 shadow-xl lg:shadow-none" : "-translate-x-full"
        }`}
      >
        <div className="flex-1 overflow-y-auto no-scrollbar">
          <div className="h-16 pl-5 pr-3 flex items-center justify-between">
            <button
              type="button"
              onClick={onBrandClick}
              className="h-10 flex items-center gap-2.5 cursor-pointer text-left shrink-0"
            >
              <CloudLogo className="w-8 h-8" />
              <span className="font-semibold text-[19px] tracking-tight text-[#111827]">
                PocketNode
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden w-10 h-10 -mr-2 inline-flex items-center justify-center rounded-full shrink-0 text-gray-500 hover:bg-gray-200/60 cursor-pointer"
              aria-label="Close sidebar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav aria-label="Primary" className="px-3 mt-1 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const navClass = (isActive) =>
                `w-full flex items-center gap-3 px-4 py-2.5 rounded-2xl text-[14px] transition-all cursor-pointer ${
                  isActive
                    ? "pn-neu-pill text-[#111827] font-semibold"
                    : "text-[#4B5563] font-medium hover:bg-white/60 hover:text-[#111827]"
                }`;
              const renderContent = (isActive) => (
                <>
                  <Icon
                    className={`w-[18px] h-[18px] shrink-0 ${
                      isActive ? "text-[#111827]" : "text-[#6B7280]"
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </>
              );
              const isActive =
                activeNav === item.id || (item.matchActive && item.matchActive(activeNav));

              // URL-driven items navigate via NavLink (proper history/back support);
              // legacy items without a path fall back to the onSelectNav callback.
              if (item.path) {
                return (
                  <NavLink
                    key={item.id || item.path}
                    to={item.path}
                    end={item.end ?? false}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive: linkActive }) => navClass(linkActive || isActive)}
                  >
                    {({ isActive: linkActive }) => renderContent(linkActive || isActive)}
                  </NavLink>
                );
              }

              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => {
                    onSelectNav?.(item.id);
                    setSidebarOpen(false);
                  }}
                  className={navClass(isActive)}
                >
                  {renderContent(isActive)}
                </button>
              );
            })}

            {secondaryLinks.length > 0 && (
              <div className="pt-2 mt-2 border-t border-gray-200/80 space-y-1">
                {secondaryLinks.map((link) => {
                  const Icon = link.icon;
                  const navClass = (isActive) =>
                    `w-full flex items-center gap-3 px-4 py-2.5 rounded-2xl text-[14px] transition-all cursor-pointer ${
                      isActive
                        ? "pn-neu-pill text-[#111827] font-semibold"
                        : "text-[#4B5563] font-medium hover:bg-white/60 hover:text-[#111827]"
                    }`;
                  const renderContent = (isActive) => (
                    <>
                      <Icon
                        className={`w-[18px] h-[18px] shrink-0 ${
                          isActive ? "text-[#111827]" : "text-[#6B7280]"
                        }`}
                      />
                      <span className="truncate">{link.label}</span>
                    </>
                  );
                  return (
                    <NavLink
                      key={link.path}
                      to={link.path}
                      end={link.end ?? false}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) => navClass(isActive || link.active)}
                    >
                      {({ isActive }) => renderContent(isActive || link.active)}
                    </NavLink>
                  );
                })}
              </div>
            )}
          </nav>
        </div>

        {/* Bottom Storage Meter */}
        <div className="p-4 space-y-3 shrink-0">
          {!isStandalone && (
            <button
              type="button"
              onClick={() => {
                setSidebarOpen(false);
                promptInstall();
              }}
              className="pn-neu-tile w-full flex items-center gap-2.5 px-4 py-2.5 rounded-2xl text-[13.5px] font-semibold text-[#111827] cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Install App</span>
            </button>
          )}

          <div className="px-2 pt-2 border-t border-gray-200/80">
            <div className="text-[13px] font-semibold text-[#1F2937] mb-2">Storage</div>
            <div className="pn-neu-inset w-full h-2 rounded-full overflow-hidden p-[1px]">
              <div
                style={{ width: `${storagePct}%` }}
                className="h-full bg-[#111827] rounded-full transition-all duration-500"
              />
            </div>
            <div className="text-[12px] text-gray-500 mt-1.5">
              {storage
                ? `${formatStorageGb(storage.used_bytes)} of ${formatStorageGb(storage.total_bytes)} used`
                : "Loading storage..."}
            </div>
          </div>
        </div>
      </aside>

      {/* ==================== RIGHT WORKSPACE ==================== */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 h-full">
        {/* Top Bar (pure white in light, pure black in dark) */}
        <div
          className="pn-bar-surface shrink-0 border-b border-gray-200/70 sm:border-transparent"
          style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
        >
        <header className="h-14 sm:h-16 px-3 sm:px-6 flex items-center gap-1.5 sm:gap-3 shrink-0">
          {/* Left cluster: menu / brand / current path — one aligned row.
              The menu button keeps the same 40px box as the other header
              icons so everything shares one center line. */}
          <div className="flex items-center gap-1.5 shrink-0 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden pn-neu-pill w-10 h-10 inline-flex items-center justify-center rounded-full shrink-0 text-gray-800 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onBrandClick}
              className="lg:hidden h-10 flex items-center gap-2 min-w-0 px-1 cursor-pointer"
            >
              <CloudLogo className="w-7 h-7 shrink-0" />
              <span className="font-semibold text-[18px] tracking-tight text-[#111827] truncate">
                PocketNode
              </span>
            </button>
          </div>

          {/* Desktop Search Pill */}
          <div className="hidden sm:flex flex-1 min-w-0 max-w-xl items-center">
            <div className="relative w-full">
              <Search className="w-[17px] h-[17px] text-gray-500 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange?.(e.target.value)}
                placeholder={searchPlaceholder}
                className="pn-neu-inset w-full h-11 pl-11 pr-9 focus:bg-white rounded-xl text-[14px] text-gray-900 placeholder-gray-500 outline-none transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange?.("")}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Top-Right Icons (Search, ?, Avatar) — Settings lives inside the avatar menu */}
          <div className="ml-auto flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileSearchOpen((v) => !v)}
              className="sm:hidden pn-neu-pill w-10 h-10 inline-flex items-center justify-center rounded-full shrink-0 text-gray-700 cursor-pointer"
              aria-label="Search"
            >
              <Search className="w-[18px] h-[18px]" />
            </button>

            {!isStandalone && (
              <button
                type="button"
                onClick={promptInstall}
                className="lg:hidden pn-neu-pill w-10 h-10 inline-flex items-center justify-center rounded-full shrink-0 text-gray-800 cursor-pointer"
                title="Install App"
                aria-label="Install App"
              >
                <Download className="w-[18px] h-[18px]" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="hidden sm:inline-flex w-10 h-10 items-center justify-center rounded-full shrink-0 text-gray-600 hover:bg-gray-200/60 cursor-pointer transition-colors"
              title="Help"
              aria-label="Help"
            >
              <HelpCircle className="w-5 h-5" />
            </button>

            <ProfileDropdown serverInfo={serverInfo} theme={theme} />
          </div>
        </header>

        {/* Mobile Expandable Search Row */}
        {mobileSearchOpen && (
          <div className="sm:hidden px-3.5 pb-2.5 shrink-0">
            <div className="relative">
              <Search className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => onSearchChange?.(e.target.value)}
                placeholder={searchPlaceholder}
                className="pn-neu-inset w-full h-10 pl-10 pr-8 rounded-xl text-[13.5px] text-gray-900 placeholder-gray-500 outline-none focus:border-gray-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange?.("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}
        </div>

        {/* Main Frosted Glass + Soft Neumorphic Surface */}
        <div className="flex-1 min-h-0 px-0 sm:px-4 sm:pb-4 lg:pr-6 flex flex-col">
          <div id="pn-scroll-container" className="pn-glass flex-1 min-h-0 sm:rounded-2xl overflow-y-auto overscroll-y-contain">
            <main ref={mainRef} className="px-4 sm:px-6 py-4 sm:py-5 pb-28 lg:pb-8 max-w-[1400px] w-full mx-auto">
              {children}
            </main>
          </div>
        </div>

        {bottomBar}
      </div>

      {/* Help Modal */}
      {helpOpen && (
        <div
          onClick={() => setHelpOpen(false)}
          className="pn-dialog-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="pn-glass-dialog pn-modal-in rounded-3xl max-w-md w-full p-6"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <CloudLogo className="w-7 h-7" />
                <h3 className="text-[17px] font-bold text-gray-900">PocketNode Help</h3>
              </div>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="p-1.5 rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-2 text-[13.5px] text-gray-600 leading-relaxed list-disc pl-5">
              <li>Use Upload or drag &amp; drop to add multiple files at once.</li>
              <li>Files uploaded to root sort automatically into categories.</li>
              <li>Deleted files are removed permanently.</li>
            </ul>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="px-4 h-9 rounded-xl bg-[#111827] hover:bg-[#1F2937] text-white text-[13.5px] font-medium cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
