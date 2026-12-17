import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Cloud,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FilePlus2,
  FileText,
  Folder,
  FolderPlus,
  HardDrive,
  Home,
  KeyRound,
  Lock,
  Menu,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Server,
  Settings,
  Shield,
  Trash2,
  Upload,
  UserPlus,
  Users,
  Wifi,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConnectQr } from "@/components/ConnectQr";
import { FileTypeIcon } from "@/components/FileIcons";
import { MobileTabBar } from "@/components/MobileTabBar";
import { ThemeSelector } from "@/components/ThemeSelector";
import { apiFetch, apiJson, useAuth } from "@/lib/auth";
import { formatBytes, formatRelativeTime, formatStorageGb } from "@/lib/format";
import { themeForMode, useTheme } from "@/lib/theme";
import { useToast } from "@/lib/toast";
import { useTransfers } from "@/lib/transfers";

const ADMIN_NAV = [
  { id: "Dashboard", label: "Dashboard", icon: Home, path: "/admin/dashboard" },
  { id: "Users", label: "Users", icon: Users, path: "/admin/users" },
  { id: "Storage", label: "Storage", icon: HardDrive, path: "/admin/storage" },
  { id: "Settings", label: "Settings", icon: Settings, path: "/admin/settings" },
];

const SECTION_BY_PATH = {
  dashboard: "Dashboard",
  users: "Users",
  storage: "Storage",
  settings: "Settings",
};

export function AdminPanelPage() {
  const { user, isAdmin, loading: authLoading, refresh: refreshAuth } = useAuth();
  const { showToast } = useToast();
  const { uploadFiles } = useTransfers();
  const { resolved: resolvedTheme } = useTheme();
  const navigate = useNavigate();

  // Admin now follows the account's saved appearance theme (chosen in
  // Admin → Settings, stored in the DB per admin/user account) instead of
  // being forced to light. ThemeProvider applies the resolved mode.
  const uploadRef = useRef(null);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  // Navigation is URL-driven: /admin/<section>, FS browser in ?scope=&dir=
  // params, so browser back/forward, refresh and deep links all work.
  const location = useLocation();
  const activeNav =
    SECTION_BY_PATH[location.pathname.replace(/^\/admin\/?/, "").split("/")[0]] || null;
  const [searchParams, setSearchParams] = useSearchParams();
  const searchQuery = searchParams.get("q") || "";
  const setSearchQuery = useCallback(
    (value) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value) next.set("q", value);
          else next.delete("q");
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );
  const handleSelectNav = useCallback(
    (name) => {
      const item = ADMIN_NAV.find((i) => i.id === name);
      navigate(item?.path || "/admin/dashboard");
    },
    [navigate]
  );
  const [loading, setLoading] = useState(true);

  const [overview, setOverview] = useState(null);
  const [library, setLibrary] = useState(null);

  // Admin FS browser state (in the URL: ?scope=media|mobile&dir=<path>)
  const fsScope = searchParams.get("scope") === "mobile" ? "mobile" : "media";
  const fsDir = searchParams.get("dir") || "";
  const updateFsParams = useCallback(
    (updates, { replace = false } = {}) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(updates)) {
            if (value) next.set(key, value);
            else next.delete(key);
          }
          return next;
        },
        { replace }
      );
    },
    [setSearchParams]
  );
  const setFsScope = useCallback(
    (scope) => updateFsParams({ scope: scope === "mobile" ? "mobile" : "", dir: "" }),
    [updateFsParams]
  );
  const setFsDir = useCallback((dir) => updateFsParams({ dir }), [updateFsParams]);
  const [fsFolders, setFsFolders] = useState([]);
  const [fsFiles, setFsFiles] = useState([]);
  const [fsLoading, setFsLoading] = useState(false);

  const [publishUrl, setPublishUrl] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState("user");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);
  const [lastCreatedUser, setLastCreatedUser] = useState(null);
  const [copiedCreds, setCopiedCreds] = useState(false);
  const [networkInfo, setNetworkInfo] = useState(null);
  const [scanningNet, setScanningNet] = useState(false);
  const [copiedNetUrl, setCopiedNetUrl] = useState("");
  const [qrItem, setQrItem] = useState(null);
  const lastNetEventIdRef = useRef(0);

  useEffect(() => {
    if (!qrItem) return;
    const onKey = (e) => {
      if (e.key === "Escape") setQrItem(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [qrItem]);

  useEffect(() => {
    if (!authLoading && !isAdmin) {
      navigate("/vault/home", { replace: true });
    }
  }, [authLoading, isAdmin, navigate]);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, lib] = await Promise.all([
        apiJson("/api/admin/overview"),
        apiJson("/api/admin/library"),
      ]);
      setOverview(ov);
      setLibrary(lib);
      setPublishUrl(ov?.discovery?.tunnel_url || "");
      if (ov?.network) {
        setNetworkInfo(ov.network);
        const latestEvt = ov.network.events?.[0];
        if (latestEvt?.id) lastNetEventIdRef.current = latestEvt.id;
      }
    } catch (err) {
      showToast(err.message || "Failed to load admin overview", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const loadFs = useCallback(
    async (scope = fsScope, dir = fsDir) => {
      setFsLoading(true);
      try {
        const qs = new URLSearchParams({ scope, dir });
        const data = await apiJson(`/api/admin/fs/list?${qs.toString()}`);
        setFsFolders((data.folders || []).map((f) => ({ ...f, isDir: true, kind: "folder" })));
        setFsFiles((data.files || []).map((f) => ({ ...f, isDir: false })));
      } catch (err) {
        showToast(err.message || "Failed to list directory", "error");
      } finally {
        setFsLoading(false);
      }
    },
    [fsScope, fsDir, showToast]
  );

  useEffect(() => {
    if (isAdmin) {
      loadAdminData();
    }
  }, [isAdmin, loadAdminData]);

  const scanNetworkIps = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setScanningNet(true);
      try {
        const data = await apiJson("/api/admin/network");
        setNetworkInfo(data);
        const latestEvt = data?.events?.[0];
        if (latestEvt?.id && latestEvt.id > lastNetEventIdRef.current) {
          lastNetEventIdRef.current = latestEvt.id;
          showToast(latestEvt.message, "info");
        } else if (!silent) {
          showToast(`Scanned ${data?.interfaces?.length || 0} network interface(s)`, "success");
        }
      } catch (err) {
        if (!silent) showToast(err.message || "Failed to scan network IPs", "error");
      } finally {
        if (!silent) setScanningNet(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (!isAdmin || activeNav !== "Dashboard") return;
    const timer = setInterval(() => {
      scanNetworkIps({ silent: true });
    }, 6000);
    return () => clearInterval(timer);
  }, [isAdmin, activeNav, scanNetworkIps]);

  const handleCopyNetUrl = (url) => {
    if (!url) return;
    const markCopied = () => {
      setCopiedNetUrl(url);
      showToast(`Copied ${url}`, "success");
      setTimeout(() => setCopiedNetUrl((prev) => (prev === url ? "" : prev)), 2000);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).then(markCopied).catch(() => {});
      return;
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = url;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      markCopied();
    } catch {
      showToast("Could not copy URL", "error");
    }
  };

  useEffect(() => {
    if (isAdmin && activeNav === "Storage") {
      loadFs(fsScope, fsDir);
    }
  }, [isAdmin, activeNav, fsScope, fsDir, loadFs]);

  const handleTriggerScan = async () => {
    try {
      await apiJson("/api/admin/library/scan", { method: "POST", body: "{}" });
      showToast("Media library rescan started", "success");
      setTimeout(loadAdminData, 1000);
    } catch (err) {
      showToast(err.message || "Scan failed", "error");
    }
  };

  const handleClearThumbs = async () => {
    try {
      const res = await apiJson("/api/admin/library/thumbs", { method: "POST", body: "{}" });
      showToast(`Cleared ${res.removed || 0} cached thumbnails`, "success");
      loadAdminData();
    } catch (err) {
      showToast(err.message || "Failed to clear thumbnails", "error");
    }
  };

  const generateStrongPassword = () => {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
    const bytes = new Uint8Array(14);
    crypto.getRandomValues(bytes);
    const pw = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
    setNewPassword(pw);
    setShowNewPassword(true);
  };

  const handleCopyCreatedCreds = async () => {
    if (!lastCreatedUser) return;
    const text = `PocketNode Login\nRole: ${lastCreatedUser.role}\nUsername: ${lastCreatedUser.username}\nPassword: ${lastCreatedUser.password}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCreds(true);
      showToast("Credentials copied to clipboard", "success");
      setTimeout(() => setCopiedCreds(false), 2000);
    } catch {
      showToast("Could not access clipboard", "error");
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    const cleanUser = newUsername.trim();
    if (!cleanUser || !newPassword) {
      showToast("Enter a username and password", "error");
      return;
    }
    setCreatingUser(true);
    try {
      const res = await apiJson("/api/admin/users/create", {
        method: "POST",
        body: JSON.stringify({
          username: cleanUser,
          password: newPassword,
          role: newRole,
        }),
      });
      const created = res?.user || { username: cleanUser, role: newRole };
      showToast(`Created ${created.role} account "${created.username}"`, "success");
      setLastCreatedUser({
        username: created.username,
        password: newPassword,
        role: created.role,
      });
      setCopiedCreds(false);
      setNewUsername("");
      setNewPassword("");
      setNewRole("user");
      setShowNewPassword(false);
      loadAdminData();
    } catch (err) {
      showToast(err.message || "Could not create user", "error");
    } finally {
      setCreatingUser(false);
    }
  };

  const handleToggleRole = async (targetUser) => {
    const nextRole = targetUser.role === "admin" ? "user" : "admin";
    try {
      await apiJson("/api/admin/users/role", {
        method: "POST",
        body: JSON.stringify({ username: targetUser.username, role: nextRole }),
      });
      showToast(`Updated ${targetUser.username} to ${nextRole}`, "success");
      loadAdminData();
    } catch (err) {
      showToast(err.message || "Role update failed", "error");
    }
  };

  const handleDeleteUser = async (targetUser) => {
    if (!window.confirm(`Delete user "${targetUser.username}"?`)) return;
    try {
      await apiJson("/api/admin/users/delete", {
        method: "POST",
        body: JSON.stringify({ username: targetUser.username }),
      });
      showToast(`Deleted user ${targetUser.username}`, "success");
      loadAdminData();
    } catch (err) {
      showToast(err.message || "Delete user failed", "error");
    }
  };

  const handleFsUpload = async (e) => {
    const selected = Array.from(e.target.files || []);
    e.target.value = "";
    if (!selected.length) return;
    try {
      const { okCount, aborted } = await uploadFiles(selected, {
        buildUrl: (file) => {
          const qs = new URLSearchParams({ scope: fsScope, dir: fsDir, name: file.name });
          return `/api/admin/fs/upload?${qs.toString()}`;
        },
      });
      if (!aborted && okCount > 0) {
        showToast(`Uploaded ${okCount} file(s)`, "success");
      } else if (aborted) {
        showToast("Upload cancelled", "info");
      }
      loadFs(fsScope, fsDir);
    } catch (err) {
      showToast(err.message || "Upload failed", "error");
    }
  };

  const handleFsMkdir = async () => {
    const name = window.prompt("New folder name:");
    if (!name || !name.trim()) return;
    try {
      await apiJson("/api/admin/fs/mkdir", {
        method: "POST",
        body: JSON.stringify({ scope: fsScope, dir: fsDir, name: name.trim() }),
      });
      showToast(`Created folder "${name.trim()}"`, "success");
      loadFs(fsScope, fsDir);
    } catch (err) {
      showToast(err.message || "Create folder failed", "error");
    }
  };

  const handleFsDelete = async (item) => {
    if (!window.confirm(`Delete "${item.name}"?`)) return;
    try {
      await apiJson("/api/admin/fs/delete", {
        method: "POST",
        body: JSON.stringify({ scope: fsScope, path: item.path }),
      });
      showToast(`Deleted "${item.name}"`, "success");
      loadFs(fsScope, fsDir);
    } catch (err) {
      showToast(err.message || "Delete failed", "error");
    }
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    setPublishing(true);
    try {
      await apiJson("/api/admin/publish", {
        method: "POST",
        body: JSON.stringify({ url: publishUrl.trim() }),
      });
      showToast("Published server URL", "success");
      loadAdminData();
    } catch (err) {
      showToast(err.message || "Publish failed", "error");
    } finally {
      setPublishing(false);
    }
  };

  const handleToggleCloudPolicy = async (key) => {
    const current = overview?.cloud_policy || { read: true, write: true, update: true };
    const next = { ...current, [key]: !current[key] };
    try {
      const res = await apiJson("/api/admin/policy", {
        method: "POST",
        body: JSON.stringify(next),
      });
      setOverview((prev) => (prev ? { ...prev, cloud_policy: res.cloud_policy } : prev));
      await refreshAuth();
      showToast(
        `Cloud ${key} access ${res.cloud_policy[key] ? "enabled" : "disabled"} for standard users`,
        "success"
      );
    } catch (err) {
      showToast(err.message || "Could not update policy", "error");
    }
  };

  const storage = overview?.storage;
  const server = overview?.server;
  const counts = library?.counts || { image: 0, video: 0, audio: 0, file: 0 };
  const usersList = useMemo(() => {
    const list = overview?.users || [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter((u) => u.username.toLowerCase().includes(q));
  }, [overview, searchQuery]);

  const storagePct = storage?.total_bytes
    ? Math.min(100, Math.round((storage.used_bytes / storage.total_bytes) * 100))
    : 0;
  const donutCircumference = 2 * Math.PI * 48; // ~301.59
  const donutOffset = donutCircumference * (1 - storagePct / 100);

  const otherFilesCount =
    (counts.image || 0) + (counts.video || 0) + (counts.audio || 0) + (counts.file || 0);
  const totalUsersCount = (overview?.users?.length || 0) + 1; // + primary .env admin

  const filteredFsItems = useMemo(() => {
    const all = [...fsFolders, ...fsFiles];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return all;
    return all.filter((i) => i.name.toLowerCase().includes(q));
  }, [fsFolders, fsFiles, searchQuery]);

  const fsBreadcrumbs = useMemo(() => {
    if (!fsDir) return [];
    const parts = fsDir.split("/").filter(Boolean);
    return parts.map((p, idx) => ({
      label: p,
      path: parts.slice(0, idx + 1).join("/"),
    }));
  }, [fsDir]);

  // Unknown /admin/<section> -> canonical dashboard.
  if (!activeNav) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  return (
    <>
    <AppShell
      theme={themeForMode(resolvedTheme, "admin")}
      onBrandClick={() => handleSelectNav("Dashboard")}
      navItems={ADMIN_NAV}
      activeNav={activeNav}
      onSelectNav={handleSelectNav}
      secondaryLinks={[
        { label: "Cloud Drive", path: "/vault/home", icon: Folder, accentColor: themeForMode(resolvedTheme, "cloud").accent },
      ]}
      storage={storage}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search in admin panel..."
      sidebarOpen={sidebarOpen}
      setSidebarOpen={setSidebarOpen}
      serverInfo={server}
      bottomBar={
        <MobileTabBar
          ariaLabel="Admin Mobile Navigation"
          items={ADMIN_NAV.map((item) => ({
            ...item,
            label: item.id === "Dashboard" ? "Home" : item.label,
          }))}
        />
      }
    >
          {/* Hidden upload input: mounted on every admin page so the +
              button works everywhere, not only on Storage. */}
          <input
            ref={uploadRef}
            type="file"
            multiple
            className="hidden"
            onChange={handleFsUpload}
          />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-7">
            <div>
              <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-gray-900">
                {activeNav}
              </h1>
            </div>

            <div className="pn-neu-card rounded-2xl px-4 py-2.5 self-start sm:self-auto">
              <div className="flex items-center gap-2 text-[14px] font-semibold text-gray-900">
                <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A]" />
                <span>Online</span>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="py-16 text-center text-[14px] text-gray-500">
              Loading...
            </div>
          ) : activeNav === "Dashboard" ? (
            <>
              {/* Row 1: Metric Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5 mb-6">
                <div className="pn-neu-card rounded-2xl p-5 flex items-center gap-4">
                  <div className="pn-neu-inset w-12 h-12 rounded-xl flex items-center justify-center text-gray-800 shrink-0">
                    <Users className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="text-[26px] font-bold text-gray-900 leading-none">
                      {totalUsersCount}
                    </div>
                    <div className="text-[13px] font-medium text-gray-500 mt-1.5">Total Users</div>
                  </div>
                </div>

                <div className="pn-neu-card rounded-2xl p-5 flex items-center gap-4">
                  <div className="pn-neu-inset w-12 h-12 rounded-xl flex items-center justify-center text-gray-800 shrink-0">
                    <FileText className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="text-[26px] font-bold text-gray-900 leading-none">
                      {otherFilesCount}
                    </div>
                    <div className="text-[13px] font-medium text-gray-500 mt-1.5">
                      Files &amp; Media
                    </div>
                  </div>
                </div>

                <div className="pn-neu-card rounded-2xl p-5 flex flex-col justify-between">
                  <div className="flex items-center gap-3.5">
                    <div className="pn-neu-inset w-10 h-10 rounded-xl flex items-center justify-center text-gray-800 shrink-0">
                      <HardDrive className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="text-[24px] font-bold text-gray-900 leading-none">
                        {storagePct}%
                      </div>
                      <div className="text-[12.5px] font-medium text-gray-500 mt-1">
                        Storage Used
                      </div>
                    </div>
                  </div>
                  <div className="pn-neu-inset w-full h-2.5 rounded-full overflow-hidden p-[1px] mt-3.5">
                    <div
                      className="h-full bg-[#111827] rounded-full"
                      style={{ width: `${storagePct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Row 2: Storage Usage Donut + Services Status */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-6">
                <div className="lg:col-span-5 pn-neu-card rounded-2xl p-6 flex flex-col justify-between">
                  <h2 className="text-[17px] font-semibold text-gray-900 mb-4">Storage Usage</h2>

                  <div className="flex flex-col sm:flex-row items-center justify-center gap-8 my-auto py-2">
                    <div className="relative w-40 h-40 shrink-0">
                      <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                        <circle
                          cx="60"
                          cy="60"
                          r="48"
                          fill="none"
                          stroke="#E5E9F0"
                          strokeWidth="13"
                        />
                        <circle
                          cx="60"
                          cy="60"
                          r="48"
                          fill="none"
                          stroke="#111827"
                          strokeWidth="13"
                          strokeDasharray={donutCircumference}
                          strokeDashoffset={donutOffset}
                          strokeLinecap="butt"
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-[24px] font-bold text-gray-900 leading-tight">
                          {storagePct}%
                        </span>
                        <span className="text-[13px] text-gray-500 font-medium">Used</span>
                      </div>
                    </div>

                    <div className="space-y-4 w-full sm:w-auto min-w-[140px]">
                      <div className="flex items-center justify-between gap-6">
                        <div className="flex items-center gap-2.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#111827]" />
                          <span className="text-[14px] text-gray-700 font-medium">Used</span>
                        </div>
                        <span className="text-[14px] font-semibold text-gray-900">
                          {storage ? formatStorageGb(storage.used_bytes) : "-"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-6">
                        <div className="flex items-center gap-2.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-gray-300" />
                          <span className="text-[14px] text-gray-700 font-medium">Free</span>
                        </div>
                        <span className="text-[14px] font-semibold text-gray-900">
                          {storage ? formatStorageGb(storage.free_bytes) : "-"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-7 pn-neu-card rounded-2xl p-4 sm:p-6 flex flex-col justify-between">
                  <h2 className="text-[17px] font-semibold text-gray-900 mb-4">Services Status</h2>

                  <div className="divide-y divide-gray-200/80">
                    <div className="py-4 first:pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                      <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
                        <div className="pn-neu-inset w-10 h-10 rounded-xl flex items-center justify-center text-gray-800 shrink-0">
                          <Server className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[15px] font-semibold text-gray-900 truncate">
                            Media Indexer
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4 shrink-0">
                        <div className="flex items-center gap-2 text-[13.5px] sm:text-[14px] font-medium text-gray-800">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A]" />
                          <span>{library?.index?.scanning ? "Scanning" : `${library?.total || 0} indexed`}</span>
                        </div>
                        <button
                          type="button"
                          onClick={handleTriggerScan}
                          className="pn-neu-tile px-3.5 sm:px-4 py-1.5 rounded-xl text-gray-900 text-[13px] sm:text-[13.5px] font-medium cursor-pointer"
                        >
                          Rescan
                        </button>
                      </div>
                    </div>

                    <div className="py-4 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                      <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
                        <div className="pn-neu-inset w-10 h-10 rounded-xl flex items-center justify-center text-gray-800 shrink-0">
                          <Cloud className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[15px] font-semibold text-gray-900 truncate">
                            Cloud Drive &amp; Cache
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4 shrink-0">
                        <div className="flex items-center gap-2 text-[13.5px] sm:text-[14px] font-medium text-gray-800">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A]" />
                          <span>Running</span>
                        </div>
                        <button
                          type="button"
                          onClick={handleClearThumbs}
                          className="pn-neu-tile px-3.5 sm:px-4 py-1.5 rounded-xl text-gray-900 text-[13px] sm:text-[13.5px] font-medium cursor-pointer"
                        >
                          Clear Cache
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Row 3: Server Summary + Quick Actions */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 pn-neu-card rounded-2xl p-4 sm:p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-[17px] font-semibold text-gray-900">Server Details</h2>
                    <button
                      type="button"
                      onClick={loadAdminData}
                      className="inline-flex items-center gap-1 text-[13.5px] font-medium text-gray-800 hover:underline cursor-pointer"
                    >
                      <span>Refresh</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-3.5 text-[14px]">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-gray-500 shrink-0">Media Root</span>
                      <span className="text-gray-800 font-mono text-[12.5px] truncate min-w-0 flex-1 text-right">
                        {storage?.media_root || "-"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-gray-500 shrink-0">Primary Admin</span>
                      <span className="text-gray-800 font-medium truncate min-w-0 text-right">
                        {overview?.primary_admin || user}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-gray-500 shrink-0">Port / Version</span>
                      <span className="text-gray-800 font-medium truncate min-w-0 text-right">
                        :{server?.port || 8080}, {server?.version || "dev"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-gray-500 shrink-0">Public Registration</span>
                      <span className="text-gray-800 font-medium shrink-0">
                        {server?.allow_registration ? "Enabled" : "Disabled"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-5 pn-neu-card rounded-2xl p-6 flex flex-col justify-between">
                  <h2 className="text-[17px] font-semibold text-gray-900 mb-4">Quick Actions</h2>

                  <div className="grid grid-cols-3 gap-2.5 my-auto">
                    <button
                      type="button"
                      onClick={() => navigate("/vault/home")}
                      className="pn-neu-tile flex flex-col items-center justify-center gap-2.5 py-4 px-2 rounded-2xl cursor-pointer group"
                    >
                      <Folder className="w-6 h-6 text-gray-800 group-hover:scale-110 transition-transform" />
                      <span className="text-[13px] font-medium text-gray-800 text-center">
                        Cloud Drive
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSelectNav("Users")}
                      className="pn-neu-tile flex flex-col items-center justify-center gap-2.5 py-4 px-2 rounded-2xl cursor-pointer group"
                    >
                      <Users className="w-6 h-6 text-gray-800 group-hover:scale-110 transition-transform" />
                      <span className="text-[13px] font-medium text-gray-800 text-center">
                        Manage Users
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSelectNav("Settings")}
                      className="pn-neu-tile flex flex-col items-center justify-center gap-2.5 py-4 px-2 rounded-2xl cursor-pointer group"
                    >
                      <Settings className="w-6 h-6 text-gray-800 group-hover:scale-110 transition-transform" />
                      <span className="text-[13px] font-medium text-gray-800 text-center">
                        Settings
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Row 3.5: Local Network & IP Scanner (Connect URLs + Interface Location + IP Change Log) */}
              <div className="mt-6 pn-neu-card rounded-2xl p-4 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center text-gray-800 shrink-0">
                      <Wifi className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-[17px] font-semibold text-gray-900">
                        Local Network &amp; Connect URLs
                      </h2>
                      <p className="text-[12.5px] text-gray-500 truncate">
                        {networkInfo?.bind_host || "0.0.0.0"}:{networkInfo?.port || server?.port || 8080}
                        {networkInfo?.primary_location ? ` · ${networkInfo.primary_location} (${networkInfo.primary_interface})` : ""}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => scanNetworkIps({ silent: false })}
                    disabled={scanningNet}
                    className="pn-neu-tile inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-[13px] font-semibold text-[#111827] cursor-pointer disabled:opacity-60 shrink-0"
                  >
                    <RefreshCw className={`w-4 h-4 ${scanningNet ? "animate-spin" : ""}`} />
                    <span>{scanningNet ? "Scanning..." : "Scan IP"}</span>
                  </button>
                </div>

                {networkInfo?.interfaces?.length ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {networkInfo.interfaces.map((iface) => {
                      const isCopied = copiedNetUrl === iface.url;
                      return (
                        <div
                          key={`${iface.interface}-${iface.ip}`}
                          className={`rounded-2xl p-3.5 flex items-center justify-between gap-3 transition-all ${
                            iface.primary
                              ? "bg-gray-900/[0.06] border border-gray-900/20"
                              : "pn-neu-tile"
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[13.5px] font-semibold text-gray-900 truncate">
                                {iface.location}
                              </span>
                              <span className="text-[11px] font-mono px-1.5 py-0.5 rounded-md bg-white/85 border border-gray-200/80 text-gray-600">
                                {iface.interface}
                              </span>
                              {iface.primary && (
                                <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                                  Primary
                                </span>
                              )}
                            </div>
                            <div className="mt-1 text-[13px] font-mono text-gray-900 truncate">
                              {iface.url}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => setQrItem(iface)}
                            className="shrink-0 cursor-pointer rounded-[10px] transition-transform hover:scale-105"
                            title={`Scan to connect: ${iface.url}`}
                            aria-label={`Show QR code for ${iface.url}`}
                          >
                            <ConnectQr url={iface.url} size={80} padding={6} />
                          </button>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => setQrItem(iface)}
                              className="pn-neu-pill inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-semibold text-gray-800 hover:text-gray-900 cursor-pointer"
                              title={`Show QR code for ${iface.url}`}
                            >
                              <QrCode className="w-3.5 h-3.5" />
                              <span className="hidden xl:inline">QR</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopyNetUrl(iface.url)}
                              className="pn-neu-pill inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-semibold text-gray-800 hover:text-gray-900 cursor-pointer"
                              title={`Copy ${iface.url}`}
                            >
                              {isCopied ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  <span className="text-emerald-700">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                            <a
                              href={iface.url}
                              target="_blank"
                              rel="noreferrer"
                              className="p-2 rounded-xl text-gray-500 hover:text-gray-900 hover:bg-white/80"
                              title={`Open ${iface.url}`}
                              aria-label={`Open ${iface.url}`}
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="pn-neu-inset rounded-xl px-4 py-3 text-[13px] text-gray-500">
                    No network interfaces detected.
                  </div>
                )}

                {networkInfo?.events?.length > 0 && (
                  <div className="pn-neu-inset rounded-2xl p-3.5 space-y-2">
                    <div className="text-[12px] font-semibold text-gray-600 uppercase tracking-wide">
                      Recent Interface &amp; IP Changes
                    </div>
                    <div className="space-y-1.5">
                      {networkInfo.events.slice(0, 5).map((evt) => (
                        <div
                          key={evt.id}
                          className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-gray-700"
                        >
                          <div className="min-w-0 flex-1">
                            <span className="font-semibold text-gray-900">
                              {evt.location} ({evt.interface}):
                            </span>{" "}
                            <span>
                              {evt.kind === "changed"
                                ? `${evt.old_ip} → ${evt.new_ip}`
                                : evt.kind === "added"
                                ? `Connected at ${evt.new_ip}`
                                : `Disconnected (was ${evt.old_ip})`}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {evt.url && (
                              <button
                                type="button"
                                onClick={() => handleCopyNetUrl(evt.url)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/85 border border-gray-200 text-[11.5px] font-medium text-gray-900 hover:bg-white cursor-pointer"
                              >
                                <Copy className="w-3 h-3" />
                                <span>Copy URL</span>
                              </button>
                            )}
                            <span className="text-[11px] text-gray-400">
                              {formatRelativeTime(evt.timestamp)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Row 4: User Access Policy Control */}
              <div className="mt-6 pn-neu-card rounded-2xl p-4 sm:p-6">
                <div className="mb-5">
                  <h2 className="text-[17px] font-semibold text-gray-900">
                    User Access Policy (Cloud Drive)
                  </h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[
                    {
                      key: "read",
                      title: "Read",
                      icon: Eye,
                    },
                    {
                      key: "write",
                      title: "Write",
                      icon: FilePlus2,
                    },
                    {
                      key: "update",
                      title: "Update",
                      icon: Pencil,
                    },
                  ].map((perm) => {
                    const Icon = perm.icon;
                    const active = Boolean(overview?.cloud_policy?.[perm.key]);
                    return (
                      <button
                        key={perm.key}
                        type="button"
                        onClick={() => handleToggleCloudPolicy(perm.key)}
                        className={`text-left rounded-2xl p-4 flex items-center justify-between gap-3 transition-all cursor-pointer ${
                          active
                            ? "pn-neu-card border border-gray-900/25"
                            : "pn-neu-tile opacity-80 hover:opacity-100"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                              active
                                ? "bg-[#111827] text-white"
                                : "bg-gray-200/80 text-gray-500"
                            }`}
                          >
                            <Icon className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[14.5px] font-semibold text-gray-900">
                              {perm.title}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-md text-[11.5px] font-semibold shrink-0 ${
                            active
                              ? "bg-[#16A34A]/15 text-[#16A34A]"
                              : "bg-gray-200 text-gray-600"
                          }`}
                        >
                          {active ? "Allowed" : "Off"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : activeNav === "Users" ? (
            <div className="space-y-4">
              <form
                onSubmit={handleCreateUser}
                className="pn-neu-card rounded-2xl p-4 sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-gray-100 text-gray-800 flex items-center justify-center shrink-0">
                      <UserPlus className="w-4.5 h-4.5" />
                    </div>
                    <div>
                      <h2 className="text-[16px] font-semibold text-gray-900">
                        Create User ID &amp; Password
                      </h2>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-semibold ${
                      server?.allow_registration
                        ? "bg-amber-50 text-amber-700 border border-amber-200"
                        : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    }`}
                  >
                    <Lock className="w-3 h-3" />
                    <span>
                      {server?.allow_registration
                        ? "Public Sign-Up Enabled"
                        : "Admin-Only Provisioning"}
                    </span>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  <div className="sm:col-span-4">
                    <label className="block text-[12px] font-semibold text-gray-600 mb-1">
                      User ID / Username
                    </label>
                    <input
                      type="text"
                      value={newUsername}
                      onChange={(e) => setNewUsername(e.target.value)}
                      placeholder="e.g. john.doe (3-32 chars)"
                      className="pn-neu-inset w-full h-10 px-3 rounded-xl text-[13.5px] outline-none focus:border-gray-900"
                      required
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[12px] font-semibold text-gray-600">
                        Password (min 8 chars)
                      </label>
                      <button
                        type="button"
                        onClick={generateStrongPassword}
                        className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-gray-800 hover:underline cursor-pointer"
                      >
                        <KeyRound className="w-3 h-3" />
                        <span>Generate</span>
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type={showNewPassword ? "text" : "password"}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Enter strong password"
                        className="pn-neu-inset w-full h-10 pl-3 pr-10 rounded-xl text-[13.5px] outline-none focus:border-gray-900"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((v) => !v)}
                        aria-label={showNewPassword ? "Hide password" : "Show password"}
                        className="absolute right-0 top-0 w-10 h-10 flex items-center justify-center text-gray-400 hover:text-gray-700 cursor-pointer"
                      >
                        {showNewPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[12px] font-semibold text-gray-600 mb-1">
                      Role
                    </label>
                    <select
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value)}
                      className="pn-neu-inset w-full h-10 px-3 rounded-xl text-[13.5px] outline-none focus:border-gray-900"
                    >
                      <option value="user">User</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      disabled={creatingUser}
                      className="w-full h-10 px-4 rounded-xl bg-[#111827] hover:bg-[#1F2937] disabled:opacity-60 text-white text-[13.5px] font-semibold cursor-pointer"
                    >
                      {creatingUser ? "Creating..." : "Create"}
                    </button>
                  </div>
                </div>

                {lastCreatedUser && (
                  <div className="pn-glass-alert pn-modal-in mt-4 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                    <div className="text-emerald-900">
                      <span className="font-semibold">Account ready:</span>{" "}
                      <code className="font-mono font-semibold">{lastCreatedUser.username}</code>{" "}
                      ({lastCreatedUser.role}) &mdash; password:{" "}
                      <code className="font-mono">{lastCreatedUser.password}</code>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopyCreatedCreds}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-emerald-300 text-emerald-800 font-semibold hover:bg-emerald-50 cursor-pointer"
                      >
                        {copiedCreds ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedCreds ? "Copied" : "Copy"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setLastCreatedUser(null)}
                        aria-label="Dismiss"
                        className="p-1 text-emerald-700 hover:text-emerald-900 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </form>

              <div className="pn-neu-card rounded-2xl overflow-hidden">
                <div className="px-4 sm:px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                  <div className="min-w-0">
                    <h2 className="text-[17px] font-semibold text-gray-900">Registered Accounts</h2>
                  </div>
                </div>
              {usersList.length === 0 ? (
                <div className="p-10 text-center text-gray-500 text-[14px]">
                  No additional registered users yet.
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {usersList.map((u) => (
                    <div
                      key={u.username}
                      className="px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 sm:gap-4"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="w-9 h-9 rounded-full bg-gray-100 text-gray-800 font-semibold flex items-center justify-center shrink-0">
                          {u.username.slice(0, 1).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[14.5px] font-semibold text-gray-900 truncate">
                            {u.username}
                          </div>
                          <div className="text-[12px] text-gray-500">Role: {u.role}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleRole(u)}
                          className="px-3.5 py-1.5 rounded-lg border border-gray-200 text-[13px] font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
                        >
                          Make {u.role === "admin" ? "User" : "Admin"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(u)}
                          className="px-3.5 py-1.5 rounded-lg border border-red-200 text-[13px] font-medium text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              </div>
            </div>
          ) : activeNav === "Storage" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="pn-neu-inset flex items-center gap-1.5 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setFsScope("media");
                    }}
                    className={`px-3.5 py-1.5 rounded-lg text-[13px] font-semibold cursor-pointer transition-all ${
                      fsScope === "media" ? "pn-seg-active text-[#111827]" : "text-gray-500 hover:text-gray-800"
                    }`}
                  >
                    Media Root
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFsScope("mobile");
                    }}
                    className={`px-3.5 py-1.5 rounded-lg text-[13px] font-semibold cursor-pointer transition-all ${
                      fsScope === "mobile" ? "pn-seg-active text-[#111827]" : "text-gray-500 hover:text-gray-800"
                    }`}
                  >
                    Mobile Root
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => uploadRef.current?.click()}
                    className="hidden lg:inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl bg-[#111827] hover:bg-[#1F2937] text-white text-[13px] sm:text-[13.5px] font-medium cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Upload</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleFsMkdir}
                    className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-800 text-[13px] sm:text-[13.5px] font-medium cursor-pointer"
                  >
                    <FolderPlus className="w-4 h-4" />
                    <span>New Folder</span>
                  </button>
                </div>
              </div>

              {fsBreadcrumbs.length > 0 && (
                <div className="flex items-center flex-wrap gap-1 text-sm text-gray-500">
                  <button
                    type="button"
                    onClick={() => setFsDir("")}
                    className="hover:text-gray-900 cursor-pointer px-1.5 py-0.5 rounded hover:bg-gray-100"
                  >
                    Root
                  </button>
                  {fsBreadcrumbs.map((b) => (
                    <React.Fragment key={b.path}>
                      <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
                      <button
                        type="button"
                        onClick={() => setFsDir(b.path)}
                        className="hover:text-gray-900 cursor-pointer px-1.5 py-0.5 rounded hover:bg-gray-100"
                      >
                        {b.label}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
              )}

              <div className="pn-neu-card rounded-2xl divide-y divide-gray-200/60">
                {fsLoading ? (
                  <div className="p-8 text-center text-gray-500 text-[14px]">Loading...</div>
                ) : filteredFsItems.length === 0 ? (
                  <div className="p-8 text-center text-gray-500 text-[14px]">
                    Directory is empty.
                  </div>
                ) : (
                  filteredFsItems.map((item) => (
                    <div
                      key={`${item.isDir ? "d" : "f"}-${item.path}`}
                      onClick={() => item.isDir && setFsDir(item.path)}
                      className={`px-3.5 sm:px-4 py-3 flex items-center justify-between gap-3 ${
                        item.isDir ? "hover:bg-gray-50 cursor-pointer" : ""
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <FileTypeIcon file={item} />
                        <div className="min-w-0 flex-1">
                          <div className="text-[14px] font-medium text-gray-900 truncate">
                            {item.name}
                          </div>
                          <div className="text-[12px] text-gray-500 truncate">
                            {item.isDir
                              ? "Folder"
                              : `${formatBytes(item.size)}, ${formatRelativeTime(item.modified)}`}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleFsDelete(item);
                        }}
                        className="p-2 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 cursor-pointer shrink-0"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            <div className="max-w-2xl space-y-5">
              <ThemeSelector />

              <form
                onSubmit={handlePublish}
                className="pn-neu-card rounded-2xl p-4 sm:p-6 space-y-4"
              >
                <div className="flex items-center gap-3">
                  <Server className="w-5 h-5 text-gray-800 shrink-0" />
                  <div className="min-w-0">
                    <h3 className="text-[16px] font-semibold text-gray-900">
                      Publish Server URL
                    </h3>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="url"
                    value={publishUrl}
                    onChange={(e) => setPublishUrl(e.target.value)}
                    placeholder="https://your-tunnel.trycloudflare.com"
                    className="pn-neu-inset w-full min-w-0 flex-1 h-11 px-3.5 rounded-xl text-[14px] outline-none focus:border-gray-900"
                  />
                  <button
                    type="submit"
                    disabled={publishing}
                    className="w-full sm:w-auto px-5 h-11 rounded-xl bg-[#111827] hover:bg-[#1F2937] text-white text-[14px] font-semibold cursor-pointer shrink-0"
                  >
                    {publishing ? "Publishing..." : "Publish"}
                  </button>
                </div>
              </form>

              <div className="pn-neu-card rounded-2xl p-4 sm:p-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <BookOpen className="w-5 h-5 text-gray-800 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[15px] font-semibold text-gray-900">
                      Offline Admin Guide
                    </div>
                  </div>
                </div>
                <a
                  href="/admin-guide.html"
                  className="px-4 py-2 rounded-xl border border-gray-200 hover:bg-gray-50 text-[13.5px] font-medium text-gray-800 shrink-0"
                >
                  Open Guide
                </a>
              </div>
            </div>
          )}
    </AppShell>

    {/* QR connect modal: enlarged scannable code for one scanned IP URL. */}
    {qrItem && (
      <div
        className="pn-dialog-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
        onClick={() => setQrItem(null)}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="pn-glass-dialog pn-modal-in rounded-3xl w-full max-w-md p-6 text-center"
          role="dialog"
          aria-modal="true"
          aria-label={`QR code for ${qrItem.url}`}
        >
          <div className="flex items-center justify-between gap-3 mb-1">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[16px] font-bold text-gray-900 truncate">{qrItem.location}</span>
              {qrItem.primary && (
                <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 shrink-0">
                  Primary
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setQrItem(null)}
              className="w-8 h-8 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600 flex items-center justify-center cursor-pointer shrink-0"
              aria-label="Close QR code"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <p className="text-[12.5px] text-gray-500 mb-4">
            {qrItem.interface}
          </p>

          <div className="mx-auto w-full max-w-[348px]">
            <ConnectQr url={qrItem.url} size={320} padding={14} fluid />
          </div>

          <p className="mt-4 text-[13.5px] font-mono text-gray-900 break-all">{qrItem.url}</p>

          <div className="mt-5 flex gap-2">
            <button
              type="button"
              onClick={() => handleCopyNetUrl(qrItem.url)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-gray-300 hover:bg-gray-50 text-[13.5px] font-semibold text-gray-800 cursor-pointer"
            >
              {copiedNetUrl === qrItem.url ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span className="text-emerald-700">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copy URL</span>
                </>
              )}
            </button>
            <a
              href={qrItem.url}
              target="_blank"
              rel="noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#111827] hover:bg-[#1F2937] text-white text-[13.5px] font-semibold"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Open</span>
            </a>
          </div>
        </div>
      </div>
    )}

    {/* Mobile upload + button: same thumb-reachable spot as Drive,
        works on every admin page (uploads to the current FS scope/dir). */}
    <button
      type="button"
      onClick={() => uploadRef.current?.click()}
      aria-label="Upload files"
      title="Upload files"
      style={{ bottom: "calc(5.35rem + env(safe-area-inset-bottom, 0px))" }}
      className="pn-neu-pill fixed right-4 z-40 lg:hidden grid place-items-center w-16 h-16 rounded-full active:scale-95 text-gray-900 cursor-pointer"
    >
      <Plus className="w-7 h-7" />
    </button>
    </>
  );
}
