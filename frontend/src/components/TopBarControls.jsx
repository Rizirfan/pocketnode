import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Activity, Download, Folder, LayoutDashboard, LogOut, Settings } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { usePwa } from "@/lib/pwa";
import { DRIVE_THEME } from "@/lib/theme";
import { useToast } from "@/lib/toast";

export function ProfileDropdown({ serverInfo, theme = DRIVE_THEME }) {
  const { user, role, isAdmin, logout } = useAuth();
  const { isStandalone, promptInstall } = usePwa();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, []);

  const initial = (user || "U").slice(0, 1).toUpperCase();

  const handleLogout = async () => {
    setOpen(false);
    await logout();
    showToast("Signed out of PocketNode", "info");
    navigate("/login");
  };

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center focus:outline-none cursor-pointer rounded-full ring-2 ring-transparent hover:ring-[#E8F0FE] transition-all"
        title="Account Profile"
        aria-label="Account Profile"
      >
        <div
          style={{ background: theme.avatarBg }}
          className="w-8 h-8 sm:w-9 sm:h-9 rounded-full text-white font-semibold text-[14px] flex items-center justify-center shadow-2xs"
        >
          {initial}
        </div>
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-60 bg-white rounded-2xl shadow-xl border border-gray-200 py-2 z-50">
          <div className="px-4 py-2.5 border-b border-gray-100">
            <div className="text-[14px] font-semibold text-gray-900 truncate">
              {user || "User"} {isAdmin ? "(Admin)" : ""}
            </div>
            <div className="text-[12px] text-gray-500 capitalize">
              PocketNode, {role || "user"}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              navigate("/vault/home");
            }}
            className="w-full text-left px-4 py-2 text-[13.5px] text-gray-700 hover:bg-gray-50 flex items-center gap-2.5 cursor-pointer"
          >
            <Folder className="w-4 h-4 text-[#1A73E8]" />
            <span>My Storage</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              navigate("/vault/settings");
            }}
            className="w-full text-left px-4 py-2 text-[13.5px] text-gray-700 hover:bg-gray-50 flex items-center gap-2.5 cursor-pointer"
          >
            <Settings className="w-4 h-4 text-[#1A73E8]" />
            <span>Settings</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                navigate("/admin/dashboard");
              }}
              className="w-full text-left px-4 py-2 text-[13.5px] text-gray-700 hover:bg-gray-50 flex items-center gap-2.5 cursor-pointer"
            >
              <LayoutDashboard className="w-4 h-4 text-[#1A73E8]" />
              <span>Admin Panel</span>
            </button>
          )}

          {!isStandalone && (
            <>
              <div className="border-t border-gray-100 my-1" />
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  promptInstall();
                }}
                className="w-full text-left px-4 py-2 text-[13.5px] font-medium text-[#1A73E8] hover:bg-blue-50/60 flex items-center gap-2.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Install App</span>
              </button>
            </>
          )}

          {serverInfo && (
            <>
              <div className="border-t border-gray-100 my-1" />
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  showToast(
                    `Server Online (${serverInfo.system || "Host"}, ${serverInfo.arch || "ARM"})`,
                    "success"
                  );
                }}
                className="w-full text-left px-4 py-2 text-[13.5px] font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2.5 cursor-pointer"
              >
                <Activity className="w-4 h-4 text-emerald-600" />
                <span>Server Online</span>
              </button>
            </>
          )}

          <div className="border-t border-gray-100 my-1" />
          <button
            type="button"
            onClick={handleLogout}
            className="w-full text-left px-4 py-2 text-[13.5px] text-red-600 font-medium hover:bg-red-50 flex items-center gap-2.5 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      )}
    </div>
  );
}
