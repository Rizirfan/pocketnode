import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowUp,
  ChevronRight,
  Clock,
  Download,
  Edit3,
  Eye,
  Folder,
  FolderInput,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Home,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Menu,
  MoreVertical,
  Plus,
  Search,
  Settings,
  Shield,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { DriveFilesView, GridFileVisual } from "@/components/DriveFilesView";
import { DriveHomeView } from "@/components/DriveHomeView";
import { FileTypeIcon } from "@/components/FileIcons";
import { MobileTabBar } from "@/components/MobileTabBar";
import { ThemeSelector } from "@/components/ThemeSelector";
import { PhotoLightbox } from "@/components/PhotoLightbox";
import { PhotosGallery } from "@/components/PhotosGallery";
import { apiFetch, apiJson, mediaUrl, useAuth } from "@/lib/auth";
import { CATEGORY_BY_ID, MEDIA_CATEGORIES, categoryForDir } from "@/lib/categories";
import { formatBytes, formatRelativeTime } from "@/lib/format";
import { themeForMode, useTheme } from "@/lib/theme";
import { useToast } from "@/lib/toast";
import { useTransfers } from "@/lib/transfers";

const NAV_ITEMS = [
  { id: "Home", label: "Home", icon: Home, path: "/vault/home" },
  { id: "My Files", label: "My Files", icon: Folder, path: "/vault/files" },
  { id: "Photos", label: "Photos", icon: ImageIcon, path: "/vault/photos" },
  { id: "Recent", label: "Recent", icon: Clock, path: "/vault/recent" },
  { id: "Starred", label: "Starred", icon: Star, path: "/vault/starred" },
  { id: "Settings", label: "Settings", icon: Settings, path: "/vault/settings" },
];

/** /vault/files/<dir...> -> server directory path ("" at the files root,
 *  and "" on every non-Files page — otherwise "/vault/home" would be
 *  sent to the API as dir="vault/home" and 404 "Directory not found"). */
function dirFromPath(pathname) {
  if (pathname !== "/vault/files" && !pathname.startsWith("/vault/files/")) return "";
  const rest = pathname.replace(/^\/vault\/files\/?/, "");
  if (!rest) return "";
  return rest
    .split("/")
    .filter(Boolean)
    .map((seg) => {
      try {
        return decodeURIComponent(seg);
      } catch {
        return seg;
      }
    })
    .join("/");
}

/** Server directory path -> canonical /vault/files/<dir...> URL. */
function filesPathForDir(dir = "") {
  const clean = String(dir || "").split("/").filter(Boolean);
  return clean.length
    ? `/vault/files/${clean.map(encodeURIComponent).join("/")}`
    : "/vault/files";
}

function sectionFromPath(pathname) {
  const section = pathname.replace(/^\/vault\/?/, "").split("/")[0];
  switch (section) {
    case "files":
      return "My Files";
    case "photos":
      return "Photos";
    case "recent":
      return "Recent";
    case "starred":
      return "Starred";
    case "settings":
      return "Settings";
    case "home":
    case "":
      return "Home";
    default:
      return null; // unknown section -> redirect home
  }
}

export function CloudDrivePage() {
  const { user, role, isAdmin, policy, logout } = useAuth();
  const { showToast } = useToast();
  const { uploadFiles, downloadFile } = useTransfers();
  const { resolved: resolvedTheme } = useTheme();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const photoInputRef = useRef(null);

  const canRead = isAdmin || Boolean(policy?.read);
  const canWrite = isAdmin || Boolean(policy?.write);
  const canUpdate = isAdmin || Boolean(policy?.update);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  // Navigation is URL-driven: section + folder come from the address bar,
  // so browser back/forward, refresh and deep links all work.
  const location = useLocation();
  const activeNav = sectionFromPath(location.pathname);
  const currentDir = dirFromPath(location.pathname);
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
  const setCurrentDir = useCallback(
    (dir) => {
      navigate(filesPathForDir(dir));
    },
    [navigate]
  );
  const [layout, setLayout] = useState(() => localStorage.getItem("pn_drive_layout") || "list");
  const [sortAsc, setSortAsc] = useState(true);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  const [folders, setFolders] = useState([]);
  const [files, setFiles] = useState([]);
  const [favoritePaths, setFavoritePaths] = useState(() => new Set());
  const [starredItems, setStarredItems] = useState([]);
  const [photoItems, setPhotoItems] = useState([]);
  const [photoMemories, setPhotoMemories] = useState([]);
  const [photoNextCursor, setPhotoNextCursor] = useState(null);
  const [photoTotalCount, setPhotoTotalCount] = useState(null);
  const [loadingMorePhotos, setLoadingMorePhotos] = useState(false);
  const [lightboxState, setLightboxState] = useState(null);
  const [recentItems, setRecentItems] = useState([]);
  const [libraryStats, setLibraryStats] = useState(null);
  const [storage, setStorage] = useState(null);

  const [openMenuId, setOpenMenuId] = useState(null);
  const [actionSheetItem, setActionSheetItem] = useState(null);
  const [previewItem, setPreviewItem] = useState(null);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [renameTarget, setRenameTarget] = useState(null);
  const [renameValue, setRenameValue] = useState("");
  const [moveTarget, setMoveTarget] = useState(null);
  const [moveBrowseDir, setMoveBrowseDir] = useState("");
  const [moveFolders, setMoveFolders] = useState([]);
  const [moveLoading, setMoveLoading] = useState(false);
  const [moveNewFolder, setMoveNewFolder] = useState("");
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadModalMode, setUploadModalMode] = useState("files");
  const [queuedFiles, setQueuedFiles] = useState([]);
  const [uploadDragActive, setUploadDragActive] = useState(false);

  const longPressTimerRef = useRef(null);
  const touchOriginRef = useRef({ x: 0, y: 0 });
  const longPressedRef = useRef(false);

  const loadDirectory = useCallback(
    async (dir = currentDir) => {
      if (!canRead) {
        setLoading(false);
        setFolders([]);
        setFiles([]);
        return;
      }
      setLoading(true);
      try {
        const qs = new URLSearchParams({ dir, kind: "all" });
        const [dirData, favData] = await Promise.all([
          apiJson(`/api/media?${qs.toString()}`),
          apiJson("/api/photos/timeline?kind=all&favorite=1&limit=200").catch(() => ({ items: [] })),
        ]);
        setFolders((dirData.folders || []).map((f) => ({ ...f, isDir: true, kind: "folder" })));
        setFiles((dirData.files || []).map((f) => ({ ...f, isDir: false })));
        setStorage(dirData.storage || null);
        const favList = favData.items || [];
        setStarredItems(favList);
        setFavoritePaths(new Set(favList.map((i) => i.path)));
      } catch (err) {
        showToast(err.message || "Failed to load files", "error");
      } finally {
        setLoading(false);
      }
    },
    [currentDir, canRead, showToast]
  );

  const loadLibraryTabs = useCallback(async () => {
    if (!canRead) return;
    try {
      const [photosData, recentData, favData, memoriesData, statsData] = await Promise.all([
        apiJson("/api/photos/timeline?kind=image&limit=200"),
        apiJson("/api/photos/timeline?kind=all&limit=100"),
        apiJson("/api/photos/timeline?kind=all&favorite=1&limit=200"),
        apiJson("/api/photos/memories").catch(() => ({ items: [] })),
        apiJson("/api/photos/stats").catch(() => null),
      ]);
      setPhotoItems(photosData.items || []);
      setPhotoNextCursor(photosData.next || null);
      setPhotoTotalCount(
        typeof photosData.counts?.image === "number" ? photosData.counts.image : null
      );
      setPhotoMemories(memoriesData.items || []);
      setRecentItems(recentData.items || []);
      if (statsData) setLibraryStats(statsData);
      const favList = favData.items || [];
      setStarredItems(favList);
      setFavoritePaths(new Set(favList.map((i) => i.path)));
    } catch {
      // handled gracefully when index is warming up
    }
  }, [canRead]);

  const loadMorePhotos = useCallback(async () => {
    if (!canRead || !photoNextCursor || loadingMorePhotos) return;
    setLoadingMorePhotos(true);
    try {
      const qs = new URLSearchParams({
        kind: "image",
        limit: "200",
        before: String(photoNextCursor.before || 0),
        before_path: photoNextCursor.beforePath || "",
      });
      const data = await apiJson(`/api/photos/timeline?${qs.toString()}`);
      const incoming = data.items || [];
      setPhotoItems((prev) => {
        const seen = new Set(prev.map((i) => i.path));
        const merged = [...prev];
        for (const item of incoming) {
          if (!seen.has(item.path)) {
            seen.add(item.path);
            merged.push(item);
          }
        }
        return merged;
      });
      setPhotoNextCursor(data.next || null);
    } catch {
      // ignore transient pagination error
    } finally {
      setLoadingMorePhotos(false);
    }
  }, [canRead, photoNextCursor, loadingMorePhotos]);

  useEffect(() => {
    loadDirectory(currentDir);
  }, [currentDir, loadDirectory]);

  useEffect(() => {
    if (
      activeNav === "Home" ||
      activeNav === "Photos" ||
      activeNav === "Recent" ||
      activeNav === "Starred"
    ) {
      loadLibraryTabs();
    }
  }, [activeNav, loadLibraryTabs]);

  useEffect(() => {
    const closeMenus = () => setOpenMenuId(null);
    document.addEventListener("click", closeMenus);
    return () => document.removeEventListener("click", closeMenus);
  }, []);

  const changeLayout = (next) => {
    setLayout(next);
    localStorage.setItem("pn_drive_layout", next);
  };

  const handleSelectNav = (name) => {
    setSidebarOpen(false);
    const item = NAV_ITEMS.find((i) => i.id === name);
    navigate(item?.path || "/vault/home");
  };

  const uploadFileList = async (selectedFiles) => {
    const selected = Array.from(selectedFiles || []);
    if (!selected.length) return;

    setUploading(true);
    try {
      const { okCount, results, aborted } = await uploadFiles(selected, {
        buildUrl: (file) => {
          const qs = new URLSearchParams({ dir: currentDir, name: file.name });
          return `/api/media/upload?${qs.toString()}`;
        },
      });
      const sortedCategories = new Set(
        (results || []).map((r) => r?.category).filter(Boolean)
      );
      const sortedLabels = [...sortedCategories].map((id) => CATEGORY_BY_ID[id]?.label || id);
      if (!aborted && okCount > 0) {
        showToast(
          sortedLabels.length
            ? `Uploaded ${okCount} file${okCount === 1 ? "" : "s"} — sorted into ${sortedLabels.join(", ")}`
            : `Uploaded ${okCount} file${okCount === 1 ? "" : "s"} to PocketNode`,
          "success"
        );
      } else if (aborted) {
        showToast("Upload cancelled", "info");
      }
      await loadDirectory(currentDir);
      if (activeNav === "Home" || activeNav === "Photos" || activeNav === "Recent") {
        await loadLibraryTabs();
      }
    } catch (err) {
      showToast(err.message || "Upload failed", "error");
    } finally {
      setUploading(false);
    }
  };

  const addQueuedFiles = (selectedFiles) => {
    const incoming = Array.from(selectedFiles || []);
    if (!incoming.length) return;
    setQueuedFiles((prev) => {
      const seen = new Set(prev.map((f) => `${f.name}:${f.size}:${f.lastModified}`));
      const next = [...prev];
      for (const f of incoming) {
        const key = `${f.name}:${f.size}:${f.lastModified}`;
        if (!seen.has(key)) {
          seen.add(key);
          next.push(f);
        }
      }
      return next;
    });
  };

  const openUploadModal = (mode = "files") => {
    setUploadModalMode(mode);
    setUploadModalOpen(true);
  };

  const handleUploadFiles = (event) => {
    const selected = Array.from(event.target.files || []);
    event.target.value = "";
    if (!selected.length) return;
    addQueuedFiles(selected);
    setUploadModalOpen(true);
  };

  const handleStartQueuedUpload = () => {
    if (!queuedFiles.length) return;
    const batch = [...queuedFiles];
    setQueuedFiles([]);
    setUploadModalOpen(false);
    uploadFileList(batch);
  };

  const handleCreateFolder = async (e) => {
    e?.preventDefault();
    const name = newFolderName.trim();
    if (!name) return;
    try {
      await apiJson("/api/media/mkdir", {
        method: "POST",
        body: JSON.stringify({ dir: currentDir, name }),
      });
      setNewFolderOpen(false);
      setNewFolderName("");
      showToast(`Folder "${name}" created`, "success");
      await loadDirectory(currentDir);
    } catch (err) {
      showToast(err.message || "Could not create folder", "error");
    }
  };

  const handleToggleFavorite = async (item) => {
    if (item.isDir) return;
    try {
      const res = await apiJson("/api/photos/favorite", {
        method: "POST",
        body: JSON.stringify({ path: item.path }),
      });
      setFavoritePaths((prev) => {
        const next = new Set(prev);
        if (res.favorite) next.add(item.path);
        else next.delete(item.path);
        return next;
      });
      showToast(res.favorite ? `Starred "${item.name}"` : `Unstarred "${item.name}"`, "info");
      if (activeNav === "Starred") {
        await loadLibraryTabs();
      }
    } catch (err) {
      showToast(err.message || "Could not update favorite", "error");
    }
  };

  const handleRenameSubmit = async (e) => {
    e?.preventDefault();
    if (!renameTarget) return;
    const trimmed = renameValue.trim();
    if (!trimmed || trimmed === renameTarget.name) {
      setRenameTarget(null);
      return;
    }
    try {
      await apiJson("/api/media/rename", {
        method: "POST",
        body: JSON.stringify({ path: renameTarget.path, new_name: trimmed }),
      });
      showToast(`Renamed to "${trimmed}"`, "success");
      if (lightboxState?.list?.some((p) => p.path === renameTarget.path)) {
        setLightboxState(null);
      }
      setRenameTarget(null);
      await loadDirectory(currentDir);
      if (activeNav !== "Home" && activeNav !== "My Files") {
        await loadLibraryTabs();
      }
    } catch (err) {
      showToast(err.message || "Rename failed", "error");
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete "${item.name}" permanently?`)) return;
    try {
      await apiJson("/api/media/delete", {
        method: "POST",
        body: JSON.stringify({ path: item.path }),
      });
      showToast(`Deleted "${item.name}"`, "success");
      if (previewItem?.path === item.path) setPreviewItem(null);
      setLightboxState((prev) => {
        if (!prev) return null;
        const nextList = prev.list.filter((p) => p.path !== item.path);
        if (!nextList.length) return null;
        return {
          list: nextList,
          index: Math.min(prev.index, nextList.length - 1),
        };
      });
      await loadDirectory(currentDir);
      if (activeNav !== "Home" && activeNav !== "My Files") {
        await loadLibraryTabs();
      }
    } catch (err) {
      showToast(err.message || "Delete failed", "error");
    }
  };

  const handleBatchFavoritePhotos = async (items) => {
    if (!items.length) return;
    const allAlreadyStarred = items.every((i) => favoritePaths.has(i.path));
    const targets = allAlreadyStarred
      ? items
      : items.filter((i) => !favoritePaths.has(i.path));
    try {
      for (const item of targets) {
        await apiJson("/api/photos/favorite", {
          method: "POST",
          body: JSON.stringify({ path: item.path }),
        });
      }
      setFavoritePaths((prev) => {
        const next = new Set(prev);
        for (const item of targets) {
          if (allAlreadyStarred) next.delete(item.path);
          else next.add(item.path);
        }
        return next;
      });
      showToast(
        allAlreadyStarred
          ? `Removed ${targets.length} item${targets.length === 1 ? "" : "s"} from Starred`
          : `Starred ${targets.length} item${targets.length === 1 ? "" : "s"}`,
        "info"
      );
    } catch (err) {
      showToast(err.message || "Could not update favorites", "error");
    }
  };

  const handleBatchDeletePhotos = async (items) => {
    if (!items.length) return;
    if (
      !window.confirm(
        `Delete ${items.length} item${items.length === 1 ? "" : "s"} permanently?`
      )
    ) {
      return;
    }
    try {
      for (const item of items) {
        await apiJson("/api/media/delete", {
          method: "POST",
          body: JSON.stringify({ path: item.path }),
        });
      }
      showToast(
        `Deleted ${items.length} item${items.length === 1 ? "" : "s"}`,
        "success"
      );
      await loadDirectory(currentDir);
      await loadLibraryTabs();
    } catch (err) {
      showToast(err.message || "Delete failed", "error");
    }
  };

  const openPhotoLightbox = (clickedItem, list) => {
    const source = list && list.length ? list : photoItems;
    const idx = source.findIndex((p) => p.path === clickedItem.path);
    setLightboxState({ list: source, index: idx >= 0 ? idx : 0 });
  };

  const displayedItems = useMemo(() => {
    let list = [];
    if (activeNav === "Photos") {
      list = photoItems.length
        ? photoItems
        : files.filter((f) => f.kind === "image");
    } else if (activeNav === "Starred") {
      list = starredItems;
    } else if (activeNav === "Recent") {
      list = recentItems.length
        ? [...recentItems].sort((a, b) => (b.modified || 0) - (a.modified || 0))
        : [...files].sort((a, b) => (b.modified || 0) - (a.modified || 0));
    } else {
      list = [...folders, ...files];
    }

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter((item) => item.name.toLowerCase().includes(q));
    }

    return [...list].sort((a, b) => {
      if (Boolean(a.isDir) !== Boolean(b.isDir)) {
        return a.isDir ? -1 : 1;
      }
      if (activeNav === "Recent" && sortAsc) {
        return (b.modified || 0) - (a.modified || 0);
      }
      const cmp = (a.name || "").localeCompare(b.name || "", undefined, {
        sensitivity: "base",
        numeric: true,
      });
      return sortAsc ? cmp : -cmp;
    });
  }, [activeNav, folders, files, photoItems, starredItems, recentItems, searchQuery, sortAsc]);

  const breadcrumbs = useMemo(() => {
    if (!currentDir) return [];
    const parts = currentDir.split("/").filter(Boolean);
    return parts.map((part, idx) => ({
      // Root category folders get their display label (photos -> Photos).
      label: idx === 0 ? CATEGORY_BY_ID[part.toLowerCase()]?.label || part : part,
      path: parts.slice(0, idx + 1).join("/"),
    }));
  }, [currentDir]);

  const storagePct = storage?.total_bytes
    ? Math.min(100, Math.round((storage.used_bytes / storage.total_bytes) * 100))
    : 0;

  const openItem = (item) => {
    if (longPressedRef.current) {
      longPressedRef.current = false;
      return;
    }
    if (item.isDir) {
      setCurrentDir(item.path);
      return;
    }
    // Photos & videos open in the full-screen lightbox lab (prev/next across
    // the media items of the current view); everything else uses the modal.
    if (item.kind === "image" || item.kind === "video") {
      const mediaList = (displayedItems || []).filter(
        (i) => !i.isDir && (i.kind === "image" || i.kind === "video")
      );
      openPhotoLightbox(item, mediaList.length ? mediaList : [item]);
      return;
    }
    setPreviewItem(item);
  };

  const loadMoveFolders = useCallback(
    async (dir = "") => {
      setMoveLoading(true);
      try {
        const qs = new URLSearchParams({ dir, kind: "all" });
        const data = await apiJson(`/api/media?${qs.toString()}`);
        setMoveFolders(data.folders || []);
      } catch (err) {
        showToast(err.message || "Could not list folders", "error");
      } finally {
        setMoveLoading(false);
      }
    },
    [showToast]
  );

  const openMoveModal = (item) => {
    setOpenMenuId(null);
    setActionSheetItem(null);
    setMoveTarget(item);
    setMoveNewFolder("");
    setMoveBrowseDir("");
    loadMoveFolders("");
  };

  const openBatchMoveModal = (items) => {
    if (!items.length) return;
    setOpenMenuId(null);
    setActionSheetItem(null);
    setMoveTarget({
      name: `${items.length} item${items.length === 1 ? "" : "s"}`,
      path: items[0].path,
      paths: items.map((i) => i.path),
    });
    setMoveNewFolder("");
    setMoveBrowseDir("");
    loadMoveFolders("");
  };

  const handleMoveSubmit = async (e) => {
    e?.preventDefault();
    if (!moveTarget) return;
    try {
      await apiJson("/api/media/move", {
        method: "POST",
        body: JSON.stringify({
          paths: moveTarget.paths || [moveTarget.path],
          dest_dir: moveBrowseDir,
          new_folder: moveNewFolder.trim(),
        }),
      });
      showToast(`Moved "${moveTarget.name}"`, "success");
      const movedSet = new Set(moveTarget.paths || [moveTarget.path]);
      if (lightboxState?.list?.some((p) => movedSet.has(p.path))) {
        setLightboxState(null);
      }
      setMoveTarget(null);
      await loadDirectory(currentDir);
      if (activeNav !== "Home" && activeNav !== "My Files") {
        await loadLibraryTabs();
      }
    } catch (err) {
      showToast(err.message || "Move failed", "error");
    }
  };

  const clearLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleTouchStart = (e, item) => {
    if (e.touches.length !== 1) return;
    const touch = e.touches[0];
    touchOriginRef.current = { x: touch.clientX, y: touch.clientY };
    longPressedRef.current = false;
    clearLongPress();
    longPressTimerRef.current = setTimeout(() => {
      longPressedRef.current = true;
      if (navigator.vibrate) navigator.vibrate(15);
      setActionSheetItem(item);
    }, 480);
  };

  const handleTouchMove = (e) => {
    if (!longPressTimerRef.current || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const dx = Math.abs(touch.clientX - touchOriginRef.current.x);
    const dy = Math.abs(touch.clientY - touchOriginRef.current.y);
    if (dx > 10 || dy > 10) {
      clearLongPress();
    }
  };

  const handleContextMenu = (e, item) => {
    e.preventDefault();
    e.stopPropagation();
    if (window.innerWidth < 1024) {
      setActionSheetItem(item);
    } else {
      setOpenMenuId(item.path);
    }
  };

  const moveBreadcrumbs = useMemo(() => {
    if (!moveBrowseDir) return [];
    const parts = moveBrowseDir.split("/").filter(Boolean);
    return parts.map((p, idx) => ({
      label: idx === 0 ? CATEGORY_BY_ID[p.toLowerCase()]?.label || p : p,
      path: parts.slice(0, idx + 1).join("/"),
    }));
  }, [moveBrowseDir]);

  const activeCategory = categoryForDir(currentDir);

  const mobileBottomNav = (
    <MobileTabBar
      items={[
        { id: "Home", label: "Home", icon: Home, path: "/vault/home" },
        { id: "My Files", label: "Files", icon: Folder, path: "/vault/files" },
        { id: "Photos", label: "Photos", icon: ImageIcon, path: "/vault/photos" },
        { id: "Recent", label: "Recent", icon: Clock, path: "/vault/recent" },
        { id: "Starred", label: "Starred", icon: Star, path: "/vault/starred" },
      ]}
    />
  );

  // Mobile upload FAB: thumb-reachable (bottom-right); slides away while
  // scrolling down, slides back in on scroll-up / near the top. The shell
  // scrolls its inner container (#pn-scroll-container), not the window.
  const [fabVisible, setFabVisible] = useState(true);
  const fabLastYRef = useRef(0);
  useEffect(() => {
    const el = document.getElementById("pn-scroll-container");
    if (!el) return;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = el.scrollTop;
        const last = fabLastYRef.current;
        if (y < 8) setFabVisible(true);
        else if (y > last + 4 && y > 140) setFabVisible(false);
        else if (y < last - 4) setFabVisible(true);
        fabLastYRef.current = y;
        ticking = false;
      });
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    fabLastYRef.current = 0;
    setFabVisible(true);
  }, [activeNav]);

  // Unknown /vault/<section> -> canonical home.
  if (!activeNav) {
    return <Navigate to="/vault/home" replace />;
  }

  return (
    <>
      <AppShell
        theme={themeForMode(resolvedTheme, "cloud")}
        onBrandClick={() => handleSelectNav("Home")}
        navItems={NAV_ITEMS}
        activeNav={activeNav}
        onSelectNav={handleSelectNav}
        secondaryLinks={
          isAdmin
            ? [{ label: "Admin Panel", path: "/admin/dashboard", icon: Shield }]
            : []
        }
        storage={storage}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder={activeNav === "Photos" ? "Search photos, folders, cameras..." : "Search files..."}
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        bottomBar={mobileBottomNav}
      >
        {/* Hidden upload inputs: mounted on every page so the + button
            (and every Upload control) works everywhere, incl. Settings. */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={handleUploadFiles}
        />
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*,video/*"
          multiple
          className="hidden"
          onChange={handleUploadFiles}
        />

        {/* Header & Actions */}
          <div className="flex items-center justify-between gap-3 mb-3.5">
            <div className="min-w-0">
              <h1 className="text-[20px] sm:text-[24px] leading-tight font-bold tracking-tight text-[#111827] truncate">
                {activeNav}
              </h1>
            </div>

            {activeNav !== "Settings" && canRead && (
              <div className="flex items-center justify-end gap-2 shrink-0">
                {canWrite && activeNav !== "Home" && (
                  <>
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={() => openUploadModal(activeNav === "Photos" ? "photos" : "files")}
                      className="hidden lg:inline-flex h-9 items-center justify-center gap-1.5 bg-[#111827] hover:bg-[#1F2937] disabled:opacity-60 text-white font-semibold text-[13px] px-3.5 rounded-xl cursor-pointer"
                    >
                      <Upload className={`w-3.5 h-3.5 ${uploading ? "pn-anim-upload" : ""}`} />
                      <span>
                        {uploading
                          ? "Uploading..."
                          : activeNav === "Photos"
                          ? "Upload Photos"
                          : "Upload"}
                      </span>
                    </button>

                    {activeNav !== "Photos" && (
                      <button
                        type="button"
                        onClick={() => {
                          setNewFolderName("");
                          setNewFolderOpen(true);
                        }}
                        className="pn-neu-tile h-9 inline-flex items-center justify-center gap-1.5 text-[#111827] font-semibold text-[12.5px] sm:text-[13px] px-3 sm:px-3.5 rounded-xl cursor-pointer"
                      >
                        <FolderPlus className="w-3.5 h-3.5 text-[#111827]" />
                        <span>New Folder</span>
                      </button>
                    )}
                  </>
                )}

                {activeNav !== "Photos" && activeNav !== "Home" && (
                  <div className="pn-neu-inset inline-flex items-center p-1 rounded-xl gap-1">
                    <button
                      type="button"
                      onClick={() => changeLayout("list")}
                      className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer transition-all ${
                        layout === "list"
                          ? "pn-seg-active text-gray-900"
                          : "text-gray-500 hover:text-gray-900"
                      }`}
                      title="List view"
                    >
                      <List className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => changeLayout("grid")}
                      className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer transition-all ${
                        layout === "grid"
                          ? "pn-seg-active text-gray-900"
                          : "text-gray-500 hover:text-gray-900"
                      }`}
                      title="Grid view"
                    >
                      <LayoutGrid className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Mobile-only top Categories access bar (replaces top upload action) */}
          {activeNav !== "Settings" && canRead && (
            <div className="lg:hidden mb-4">
              <div className="overflow-x-auto no-scrollbar snap-x snap-mandatory py-1 px-1 -mx-1">
                <div className="mx-auto w-max flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCurrentDir("")}
                    className={`shrink-0 snap-start whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[12px] font-semibold cursor-pointer transition-colors ${
                      activeNav === "My Files" && !currentDir
                        ? "bg-[#111827] text-white border-[#111827]"
                        : "pn-neu-tile text-gray-700"
                    }`}
                  >
                    <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                    <span>All Files</span>
                  </button>
                  {MEDIA_CATEGORIES.map((c) => {
                    const Icon = c.icon;
                    const isActive =
                      activeNav === "My Files" && categoryForDir(currentDir)?.id === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setCurrentDir(c.id)}
                        className={`shrink-0 snap-start whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[12px] font-semibold cursor-pointer transition-colors ${
                          isActive
                            ? c.chipActive || "bg-[#111827] text-white border-[#111827]"
                            : "pn-neu-tile text-gray-700"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{c.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Settings View */}
          {activeNav === "Settings" ? (
            <div className="max-w-2xl space-y-4">
              <div className="pn-neu-card rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <div className="text-[15px] font-semibold text-gray-900">Account</div>
                    <div className="text-[13px] text-gray-500">
                      Signed in as <span className="font-medium text-gray-800">{user}</span> ({role})
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await logout();
                      navigate("/login");
                    }}
                    className="px-4 py-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-[13.5px] font-medium cursor-pointer"
                  >
                    Sign Out
                  </button>
                </div>
              </div>

              <ThemeSelector />

              <div className="pn-neu-card rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[15px] font-semibold text-gray-900">Default View Layout</div>
                    <div className="text-[13px] text-gray-500">Choose list or grid view for files</div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => changeLayout("list")}
                      className={`px-3 py-1.5 rounded-lg text-[13px] font-medium cursor-pointer ${
                        layout === "list"
                          ? "bg-[#111827] text-white"
                          : "bg-gray-100 text-gray-700"
                      }`}
                    >
                      List
                    </button>
                    <button
                      type="button"
                      onClick={() => changeLayout("grid")}
                      className={`px-3 py-1.5 rounded-lg text-[13px] font-medium cursor-pointer ${
                        layout === "grid"
                          ? "bg-[#111827] text-white"
                          : "bg-gray-100 text-gray-700"
                      }`}
                    >
                      Grid
                    </button>
                  </div>
                </div>

              </div>
            </div>
          ) : !canRead ? (
            <div className="py-16 text-center max-w-md mx-auto space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-[#F5F7FA] text-gray-400 flex items-center justify-center mx-auto">
                <FolderOpen className="w-7 h-7" />
              </div>
              <h3 className="text-[16px] font-semibold text-gray-800">
                Cloud Read Access Disabled
              </h3>
              <p className="text-[13.5px] text-gray-500">
                Cloud Drive read access is disabled for your account.
              </p>
            </div>
          ) : activeNav === "Home" ? (
            <DriveHomeView
              user={user}
              storage={storage}
              stats={libraryStats}
              folders={folders}
              files={files}
              recentItems={recentItems}
              starredItems={starredItems}
              favoritePaths={favoritePaths}
              searchQuery={searchQuery}
              loading={loading}
              uploading={uploading}
              canWrite={canWrite}
              canUpdate={canUpdate}
              onOpenFolder={(folderPath) => {
                setCurrentDir(folderPath);
              }}
              onOpenFile={openItem}
              onNavigateTab={handleSelectNav}
              onToggleFavorite={handleToggleFavorite}
              onUploadClick={() => openUploadModal("files")}
              onNewFolderClick={() => {
                setNewFolderName("");
                setNewFolderOpen(true);
              }}
              onDropFiles={uploadFileList}
              onContextMenu={(e, item) => {
                e.preventDefault();
                e.stopPropagation();
                setActionSheetItem(item);
              }}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={clearLongPress}
            />
          ) : activeNav === "My Files" ? (
            <DriveFilesView
              currentDir={currentDir}
              showBreadcrumbs
              breadcrumbs={breadcrumbs}
              folders={folders}
              files={files}
              layout={layout}
              favoritePaths={favoritePaths}
              searchQuery={searchQuery}
              loading={loading}
              uploading={uploading}
              canWrite={canWrite}
              canUpdate={canUpdate}
              isAdmin={isAdmin}
              emptyTitle={activeCategory ? `No ${activeCategory.label.toLowerCase()} yet` : undefined}
              emptySubtitle={
                activeCategory
                  ? activeCategory.formats
                  : undefined
              }
              onNavigateDir={setCurrentDir}
              onOpenItem={openItem}
              onToggleFavorite={handleToggleFavorite}
              onUploadClick={() => openUploadModal("files")}
              onNewFolderClick={() => {
                setNewFolderName("");
                setNewFolderOpen(true);
              }}
              onDropFiles={uploadFileList}
              onBatchFavorite={handleBatchFavoritePhotos}
              onBatchMove={openBatchMoveModal}
              onBatchDelete={handleBatchDeletePhotos}
              onContextMenu={(e, item) => {
                e.preventDefault();
                e.stopPropagation();
                setActionSheetItem(item);
              }}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={clearLongPress}
            />
          ) : activeNav === "Photos" ? (
            <PhotosGallery
              photos={photoItems.length ? photoItems : files.filter((f) => f.kind === "image")}
              memories={photoMemories}
              totalPhotoCount={photoTotalCount}
              loading={loading}
              loadingMore={loadingMorePhotos}
              hasMore={Boolean(photoNextCursor)}
              onLoadMore={loadMorePhotos}
              favoritePaths={favoritePaths}
              searchQuery={searchQuery}
              canWrite={canWrite}
              canUpdate={canUpdate}
              isAdmin={isAdmin}
              uploading={uploading}
              onUploadClick={() => openUploadModal("photos")}
              onOpenPhoto={openPhotoLightbox}
              onToggleFavorite={handleToggleFavorite}
              onBatchFavorite={handleBatchFavoritePhotos}
              onBatchMove={openBatchMoveModal}
              onBatchDelete={handleBatchDeletePhotos}
              onContextMenu={(e, item) => {
                e.preventDefault();
                e.stopPropagation();
                setActionSheetItem(item);
              }}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={clearLongPress}
            />
          ) : loading ? (
            <div className="py-16 text-center text-[14px] text-gray-500">Loading files...</div>
          ) : displayedItems.length === 0 ? (
            <div className="py-16 text-center">
              <div className="w-14 h-14 rounded-2xl bg-[#F5F7FA] text-gray-400 flex items-center justify-center mx-auto mb-3">
                <FolderOpen className="w-7 h-7" />
              </div>
              <h3 className="text-[16px] font-semibold text-gray-800">No files found</h3>
              <p className="text-[13.5px] text-gray-500 mt-1">
                Try adjusting your search or upload a new file.
              </p>
            </div>
          ) : layout === "list" ? (
            <div className="pn-neu-card w-full rounded-2xl p-1.5 sm:p-2 overflow-visible">
              <div className="hidden sm:grid grid-cols-12 items-center px-3 sm:px-3.5 py-2.5 border-b border-gray-200/70 text-[12.5px] font-semibold text-gray-600 select-none">
                <button
                  type="button"
                  onClick={() => setSortAsc((v) => !v)}
                  className="col-span-6 flex items-center gap-1.5 cursor-pointer hover:text-gray-900 text-left"
                >
                  <span>Name</span>
                  <ArrowUp
                    className={`w-3.5 h-3.5 text-gray-600 transition-transform ${
                      sortAsc ? "rotate-0" : "rotate-180"
                    }`}
                  />
                </button>
                <div className="col-span-3">Modified</div>
                <div className="col-span-2">Size</div>
                <div className="col-span-1 text-right" />
              </div>

              <div className="divide-y divide-gray-200/60">
                {displayedItems.map((item) => {
                  const isStarred = !item.isDir && favoritePaths.has(item.path);
                  const canModify = canUpdate && (isAdmin || item.can_delete);
                  return (
                    <div
                      key={`${item.isDir ? "d" : "f"}-${item.path}`}
                      onClick={() => openItem(item)}
                      onTouchStart={(e) => handleTouchStart(e, item)}
                      onTouchMove={handleTouchMove}
                      onTouchEnd={clearLongPress}
                      onTouchCancel={clearLongPress}
                      onContextMenu={(e) => handleContextMenu(e, item)}
                      className="group flex items-center justify-between gap-2.5 sm:grid sm:grid-cols-12 sm:items-center px-3 py-2.5 sm:px-3.5 sm:py-3 hover:bg-black/[0.03] transition-colors cursor-pointer rounded-xl select-none"
                    >
                      <div className="flex-1 min-w-0 sm:col-span-6 flex items-center gap-3 pr-1 sm:pr-2">
                        <FileTypeIcon file={item} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[14.5px] sm:text-[14px] font-medium text-gray-900 truncate">
                              {item.name}
                            </span>
                            {isStarred && (
                              <Star className="w-3.5 h-3.5 text-gray-700 fill-gray-700 shrink-0 pn-star-pop" />
                            )}
                          </div>
                          <div className="sm:hidden text-[12px] text-gray-500 mt-0.5 truncate">
                            {item.isDir
                              ? "Folder"
                              : `${formatBytes(item.size)} · ${formatRelativeTime(item.modified)}`}
                          </div>
                        </div>
                      </div>

                      <div className="hidden sm:block sm:col-span-3 text-[13px] text-gray-500 truncate pr-2">
                        {item.isDir ? "Folder" : formatRelativeTime(item.modified)}
                      </div>

                      <div className="hidden sm:block sm:col-span-2 text-[13px] text-gray-500 truncate">
                        {item.isDir ? "-" : formatBytes(item.size)}
                      </div>

                      <div className="shrink-0 sm:col-span-1 flex items-center justify-end gap-0.5 relative">
                        {!item.isDir && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              downloadFile(
                                mediaUrl(item.path, { download: true }),
                                item.name,
                                item.size || 0
                              );
                            }}
                            className="p-2 sm:p-1.5 rounded-full text-gray-500 hover:bg-gray-200/70 hover:text-gray-900 transition-colors cursor-pointer"
                            title={`Download ${item.name}`}
                            aria-label={`Download ${item.name}`}
                          >
                            <Download className="w-[17px] h-[17px]" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMenuId((cur) => (cur === item.path ? null : item.path));
                          }}
                          className="p-2 sm:p-1.5 rounded-full text-gray-500 hover:bg-gray-200/70 hover:text-gray-900 transition-colors cursor-pointer"
                          aria-label={`Menu for ${item.name}`}
                          title="More actions"
                        >
                          <MoreVertical className="w-[18px] h-[18px]" />
                        </button>

                        {openMenuId === item.path && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="pn-glass-dialog pn-menu-in absolute right-2 top-9 w-48 rounded-2xl py-1.5 z-40"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                openItem(item);
                              }}
                              className="w-full text-left px-3.5 py-2 text-[13px] text-gray-700 hover:bg-gray-100/70 flex items-center gap-2.5 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5 text-gray-600" />
                              <span>{item.isDir ? "Open Folder" : "Preview"}</span>
                            </button>
                            {!item.isDir && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  downloadFile(
                                    mediaUrl(item.path, { download: true }),
                                    item.name,
                                    item.size || 0
                                  );
                                }}
                                className="w-full text-left px-3.5 py-2 text-[13px] text-gray-700 hover:bg-gray-100/70 flex items-center gap-2.5 cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5 text-gray-600" />
                                <span>Download</span>
                              </button>
                            )}
                            {!item.isDir && canUpdate && (isAdmin || item.kind !== "audio") && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  handleToggleFavorite(item);
                                }}
                                className="w-full text-left px-3.5 py-2 text-[13px] text-gray-700 hover:bg-gray-100/70 flex items-center gap-2.5 cursor-pointer"
                              >
                                <Star className={`w-3.5 h-3.5 ${isStarred ? "text-gray-900 fill-gray-900" : "text-gray-600"}`} />
                                <span>{isStarred ? "Unstar" : "Add to Starred"}</span>
                              </button>
                            )}
                            {canModify && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openMoveModal(item)}
                                  className="w-full text-left px-3.5 py-2 text-[13px] text-gray-700 hover:bg-gray-100/70 flex items-center gap-2.5 cursor-pointer"
                                >
                                  <FolderInput className="w-3.5 h-3.5 text-gray-600" />
                                  <span>Move to...</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setRenameTarget(item);
                                    setRenameValue(item.name);
                                  }}
                                  className="w-full text-left px-3.5 py-2 text-[13px] text-gray-700 hover:bg-gray-100/70 flex items-center gap-2.5 cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5 text-gray-600" />
                                  <span>Rename</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    handleDelete(item);
                                  }}
                                  className="w-full text-left px-3.5 py-2 text-[13px] text-red-600 hover:bg-red-50 flex items-center gap-2.5 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete</span>
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-3.5 pt-1">
              {displayedItems.map((item) => {
                const isStarred = !item.isDir && favoritePaths.has(item.path);
                const canModify = canUpdate && (isAdmin || item.can_delete);
                return (
                  <div
                    key={`${item.isDir ? "d" : "f"}-${item.path}`}
                    onClick={() => openItem(item)}
                    onTouchStart={(e) => handleTouchStart(e, item)}
                    onTouchMove={handleTouchMove}
                    onTouchEnd={clearLongPress}
                    onTouchCancel={clearLongPress}
                    onContextMenu={(e) => handleContextMenu(e, item)}
                    className="pn-neu-tile relative group rounded-2xl p-2.5 sm:p-3 flex flex-col justify-between gap-2.5 h-full cursor-pointer select-none"
                  >
                    <GridFileVisual item={item} />
                    <div className="flex items-start justify-between gap-1 px-0.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1 min-w-0">
                          <div className="text-[13px] sm:text-[13.5px] font-semibold text-gray-900 truncate">
                            {item.name}
                          </div>
                          {isStarred && (
                            <Star className="w-3 h-3 text-gray-700 fill-gray-700 shrink-0 pn-star-pop" />
                          )}
                        </div>
                        <div className="text-[11px] sm:text-[11.5px] text-gray-500 mt-0.5 truncate">
                          {item.isDir
                            ? "Folder"
                            : `${formatBytes(item.size)} · ${formatRelativeTime(item.modified)}`}
                        </div>
                      </div>
                      <div className="flex items-center relative shrink-0 -mr-1" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() =>
                            setOpenMenuId((cur) => (cur === item.path ? null : item.path))
                          }
                          className="p-1 rounded-full text-gray-500 hover:text-gray-900 hover:bg-gray-200/70 cursor-pointer"
                          title="More actions"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>

                        {openMenuId === item.path && (
                          <div className="pn-glass-dialog pn-menu-in absolute right-0 top-8 w-44 rounded-2xl py-1.5 z-40">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                openItem(item);
                              }}
                              className="w-full text-left px-3.5 py-2 text-[13px] text-gray-700 hover:bg-gray-100/70 flex items-center gap-2 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5 text-gray-600" />
                              <span>{item.isDir ? "Open Folder" : "Preview"}</span>
                            </button>
                            {!item.isDir && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  downloadFile(
                                    mediaUrl(item.path, { download: true }),
                                    item.name,
                                    item.size || 0
                                  );
                                }}
                                className="w-full text-left px-3.5 py-2 text-[13px] text-gray-700 hover:bg-gray-100/70 flex items-center gap-2 cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5 text-gray-600" />
                                <span>Download</span>
                              </button>
                            )}
                            {!item.isDir && canUpdate && (isAdmin || item.kind !== "audio") && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  handleToggleFavorite(item);
                                }}
                                className="w-full text-left px-3.5 py-2 text-[13px] text-gray-700 hover:bg-gray-100/70 flex items-center gap-2 cursor-pointer"
                              >
                                <Star className={`w-3.5 h-3.5 ${isStarred ? "text-gray-900 fill-gray-900" : "text-gray-600"}`} />
                                <span>{isStarred ? "Unstar" : "Add to Starred"}</span>
                              </button>
                            )}
                            {canModify && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openMoveModal(item)}
                                  className="w-full text-left px-3.5 py-2 text-[13px] text-gray-700 hover:bg-gray-100/70 flex items-center gap-2 cursor-pointer"
                                >
                                  <FolderInput className="w-3.5 h-3.5 text-gray-600" />
                                  <span>Move to...</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setRenameTarget(item);
                                    setRenameValue(item.name);
                                  }}
                                  className="w-full text-left px-3.5 py-2 text-[13px] text-gray-700 hover:bg-gray-100/70 flex items-center gap-2 cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5 text-gray-600" />
                                  <span>Rename</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    handleDelete(item);
                                  }}
                                  className="w-full text-left px-3.5 py-2 text-[13px] text-red-600 hover:bg-red-50 flex items-center gap-2 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete</span>
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
      </AppShell>

      {/* Mobile upload FAB (thumb zone, bottom-right above the tab bar).
          Hides while scrolling down, reappears on scroll-up — animated. */}
      {canRead && canWrite && activeNav !== "Settings" && activeNav !== "Home" && (
        <button
          type="button"
          onClick={() => openUploadModal(activeNav === "Photos" ? "photos" : "files")}
          aria-label="Upload files"
          title="Upload files"
          style={{ bottom: "calc(5.35rem + env(safe-area-inset-bottom, 0px))" }}
          className={`pn-neu-pill fixed right-4 z-40 lg:hidden grid place-items-center w-16 h-16 rounded-full active:scale-95 text-gray-900 cursor-pointer transition-all duration-300 ease-out ${
            fabVisible ? "translate-y-0 opacity-100" : "translate-y-24 opacity-0 pointer-events-none"
          }`}
        >
          <Plus className={`w-7 h-7 transition-transform duration-200 ${uploadModalOpen ? "rotate-45" : ""}`} />
        </button>
      )}

      {/* ==================== MULTI-FILE UPLOAD MODAL ==================== */}
      {uploadModalOpen && (
        <div
          onClick={() => setUploadModalOpen(false)}
          className="pn-dialog-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="pn-glass-dialog pn-modal-in w-full max-w-lg rounded-3xl overflow-hidden flex flex-col max-h-[85vh]"
          >
            <div className="px-5 py-4 border-b border-gray-200/70 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-[16.5px] font-bold text-[#111827]">
                  {uploadModalMode === "photos" ? "Upload Photos & Videos" : "Upload Multiple Files"}
                </h3>
                <p className="text-[12px] text-gray-500 mt-0.5">
                  {currentDir ? `Upload to /${currentDir}` : "Upload to My Storage"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUploadModalOpen(false)}
                className="p-1.5 rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-700 cursor-pointer"
                aria-label="Close upload dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setUploadDragActive(true);
                }}
                onDragLeave={() => setUploadDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setUploadDragActive(false);
                  if (e.dataTransfer?.files?.length) {
                    addQueuedFiles(e.dataTransfer.files);
                  }
                }}
                className={`pn-neu-inset rounded-2xl p-4 sm:p-5 text-center border-2 border-dashed transition-colors ${
                  uploadDragActive ? "border-[#111827]" : "border-gray-300/80"
                }`}
              >
                <div className="w-11 h-11 rounded-2xl pn-neu-tile mx-auto mb-2.5 flex items-center justify-center text-[#111827]">
                  <Upload className={`w-5 h-5 ${uploadDragActive ? "pn-anim-upload" : ""}`} />
                </div>
                <p className="text-[13.5px] font-semibold text-gray-900 mb-3">
                  Select multiple files or drag &amp; drop here
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="pn-neu-tile h-9 px-3.5 rounded-xl text-[13px] font-semibold text-[#111827] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Select Files</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="pn-neu-tile h-9 px-3.5 rounded-xl text-[13px] font-semibold text-[#111827] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Photos / Videos</span>
                  </button>
                </div>
              </div>

              {queuedFiles.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[12.5px] px-0.5">
                    <span className="font-semibold text-gray-800">
                      {queuedFiles.length} file{queuedFiles.length === 1 ? "" : "s"} selected (
                      {formatBytes(queuedFiles.reduce((acc, f) => acc + (f.size || 0), 0))})
                    </span>
                    <button
                      type="button"
                      onClick={() => setQueuedFiles([])}
                      className="text-gray-500 hover:text-gray-900 font-medium cursor-pointer"
                    >
                      Clear all
                    </button>
                  </div>
                  <div className="pn-neu-inset rounded-2xl divide-y divide-gray-200/60 max-h-52 overflow-y-auto">
                    {queuedFiles.map((file, idx) => (
                      <div
                        key={`${file.name}-${file.size}-${file.lastModified}-${idx}`}
                        className="px-3 py-2 flex items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <FileTypeIcon file={{ name: file.name, isDir: false }} size="sm" />
                          <div className="min-w-0 flex-1">
                            <div className="text-[13px] font-medium text-gray-900 truncate">
                              {file.name}
                            </div>
                            <div className="text-[11px] text-gray-500">
                              {formatBytes(file.size || 0)}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setQueuedFiles((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1.5 rounded-full text-gray-400 hover:bg-gray-200/60 hover:text-gray-800 cursor-pointer shrink-0"
                          aria-label={`Remove ${file.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-gray-200/70 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setUploadModalOpen(false)}
                className="h-9 px-4 rounded-xl text-[13px] font-semibold text-gray-600 hover:bg-gray-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!queuedFiles.length}
                onClick={handleStartQueuedUpload}
                className="h-9 px-4 rounded-xl text-[13px] font-semibold bg-[#111827] hover:bg-[#1F2937] disabled:opacity-45 text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>
                  Upload{queuedFiles.length ? ` (${queuedFiles.length})` : ""}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== NEW FOLDER MODAL ==================== */}
      {newFolderOpen && (
        <div className="pn-dialog-backdrop fixed inset-0 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateFolder}
            className="pn-glass-dialog pn-modal-in rounded-3xl w-full max-w-md p-6"
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[16px] font-bold text-[#111827]">Create New Folder</h3>
              <button
                type="button"
                onClick={() => setNewFolderOpen(false)}
                className="w-8 h-8 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              autoFocus
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Folder name (e.g., Work Archives)"
              className="w-full h-10 px-3.5 rounded-lg border border-gray-300 focus:border-gray-900 focus:ring-2 focus:ring-gray-900/15 outline-none text-[14px] mb-4"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewFolderOpen(false)}
                className="h-9 px-3.5 rounded-lg text-[13px] font-semibold text-gray-600 hover:bg-gray-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 px-3.5 rounded-lg text-[13px] font-semibold bg-[#111827] hover:bg-[#1F2937] text-white cursor-pointer"
              >
                Create
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== RENAME MODAL ==================== */}
      {renameTarget && (
        <div className="pn-dialog-backdrop fixed inset-0 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleRenameSubmit}
            className="pn-glass-dialog pn-modal-in rounded-3xl w-full max-w-md p-6"
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[16px] font-bold text-[#111827]">Rename Item</h3>
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="w-8 h-8 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              autoFocus
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="w-full h-10 px-3.5 rounded-lg border border-gray-300 focus:border-gray-900 focus:ring-2 focus:ring-gray-900/15 outline-none text-[14px] mb-4"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="h-9 px-3.5 rounded-lg text-[13px] font-semibold text-gray-600 hover:bg-gray-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 px-3.5 rounded-lg text-[13px] font-semibold bg-[#111827] hover:bg-[#1F2937] text-white cursor-pointer"
              >
                Rename
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== PHOTO LIGHTBOX VIEWER ==================== */}
      {lightboxState && (
        <PhotoLightbox
          photos={lightboxState.list}
          activeIndex={lightboxState.index}
          onChangeIndex={(nextIndex) =>
            setLightboxState((prev) => (prev ? { ...prev, index: nextIndex } : null))
          }
          onClose={() => setLightboxState(null)}
          favoritePaths={favoritePaths}
          canUpdate={canUpdate}
          isAdmin={isAdmin}
          onToggleFavorite={handleToggleFavorite}
          onRename={(item) => {
            setRenameTarget(item);
            setRenameValue(item.name);
          }}
          onMove={openMoveModal}
          onDelete={handleDelete}
          onOpenFolder={(folderPath) => {
            setLightboxState(null);
            setCurrentDir(folderPath);
          }}
        />
      )}

      {/* ==================== FILE PREVIEW MODAL ==================== */}
      {previewItem && (
        <div className="pn-dialog-backdrop fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="pn-glass-dialog pn-modal-in rounded-3xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-gray-100 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <FileTypeIcon file={previewItem} />
                <div className="truncate">
                  <h3 className="text-[15.5px] sm:text-[16px] font-bold text-gray-900 truncate">{previewItem.name}</h3>
                  <p className="text-[12px] text-gray-500">
                    Modified {formatRelativeTime(previewItem.modified)}, {formatBytes(previewItem.size)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 flex-1 overflow-y-auto flex flex-col items-center justify-center min-h-[240px] bg-white/40">
              {previewItem.kind === "audio" ? (
                <div className="w-full max-w-md text-center space-y-4">
                  <div className="flex justify-center">
                    <FileTypeIcon file={previewItem} size="lg" />
                  </div>
                  <audio src={mediaUrl(previewItem.path)} controls className="w-full" />
                </div>
              ) : (
                <div className="text-center space-y-3">
                  <div className="mx-auto flex justify-center">
                    <FileTypeIcon file={previewItem} size="lg" />
                  </div>
                  <div className="text-[14.5px] font-semibold text-gray-800">{previewItem.name}</div>
                  <p className="text-[13px] text-gray-500">
                    Download to view this file.
                  </p>
                </div>
              )}
            </div>

            <div className="px-6 py-3.5 bg-white/55 border-t border-gray-200/70 flex flex-wrap justify-between items-center gap-3">
              <div className="flex items-center gap-3">
                {canUpdate && (isAdmin || previewItem.kind !== "audio") && (
                  <button
                    type="button"
                    onClick={() => handleToggleFavorite(previewItem)}
                    className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-gray-600 hover:text-amber-500 cursor-pointer"
                  >
                    <Star
                      className={`w-4 h-4 ${
                        favoritePaths.has(previewItem.path) ? "text-amber-400 fill-amber-400" : ""
                      }`}
                    />
                    <span>{favoritePaths.has(previewItem.path) ? "Starred" : "Star File"}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    downloadFile(
                      mediaUrl(previewItem.path, { download: true }),
                      previewItem.name,
                      previewItem.size || 0
                    )
                  }
                  className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#111827] hover:underline cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="px-4 py-2 rounded-xl text-[13.5px] font-medium bg-[#111827] text-white hover:bg-[#1F2937] cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MOBILE LONG-PRESS ACTION SHEET ==================== */}
      {actionSheetItem && (
        <div
          onClick={() => setActionSheetItem(null)}
          className="pn-dialog-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="pn-glass-dialog pn-modal-in rounded-3xl w-full max-w-md overflow-hidden pb-safe"
          >
            <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-3">
              <FileTypeIcon file={actionSheetItem} />
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-bold text-gray-900 truncate">
                  {actionSheetItem.name}
                </div>
                <div className="text-[12px] text-gray-500">
                  {actionSheetItem.isDir
                    ? "Folder"
                    : `${formatBytes(actionSheetItem.size)}, ${formatRelativeTime(
                        actionSheetItem.modified
                      )}`}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActionSheetItem(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-2 space-y-1">
              <button
                type="button"
                onClick={() => {
                  const target = actionSheetItem;
                  setActionSheetItem(null);
                  openItem(target);
                }}
                className="w-full text-left px-4 py-3 rounded-xl text-[14.5px] font-medium text-gray-800 hover:bg-gray-50 flex items-center gap-3 cursor-pointer"
              >
                <Eye className="w-4 h-4 text-gray-500" />
                <span>{actionSheetItem.isDir ? "Open Folder" : "Preview"}</span>
              </button>

              {!actionSheetItem.isDir && (
                <button
                  type="button"
                  onClick={() => {
                    const target = actionSheetItem;
                    setActionSheetItem(null);
                    downloadFile(
                      mediaUrl(target.path, { download: true }),
                      target.name,
                      target.size || 0
                    );
                  }}
                  className="w-full text-left px-4 py-3 rounded-xl text-[14.5px] font-medium text-gray-800 hover:bg-gray-50 flex items-center gap-3 cursor-pointer"
                >
                  <Download className="w-4 h-4 text-gray-700" />
                  <span>Download</span>
                </button>
              )}

              {!actionSheetItem.isDir && canUpdate && (isAdmin || actionSheetItem.kind !== "audio") && (
                <button
                  type="button"
                  onClick={() => {
                    const target = actionSheetItem;
                    setActionSheetItem(null);
                    handleToggleFavorite(target);
                  }}
                  className="w-full text-left px-4 py-3 rounded-xl text-[14.5px] font-medium text-gray-800 hover:bg-gray-50 flex items-center gap-3 cursor-pointer"
                >
                  <Star className="w-4 h-4 text-gray-700" />
                  <span>
                    {favoritePaths.has(actionSheetItem.path) ? "Unstar" : "Add to Starred"}
                  </span>
                </button>
              )}

              {canUpdate && (isAdmin || actionSheetItem.can_delete) && (
                <>
                  <button
                    type="button"
                    onClick={() => openMoveModal(actionSheetItem)}
                    className="w-full text-left px-4 py-3 rounded-xl text-[14.5px] font-medium text-gray-800 hover:bg-gray-100/70 flex items-center gap-3 cursor-pointer"
                  >
                    <FolderInput className="w-4 h-4 text-gray-700" />
                    <span>Move to Folder</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const target = actionSheetItem;
                      setActionSheetItem(null);
                      setRenameTarget(target);
                      setRenameValue(target.name);
                    }}
                    className="w-full text-left px-4 py-3 rounded-xl text-[14.5px] font-medium text-gray-800 hover:bg-gray-50 flex items-center gap-3 cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4 text-gray-500" />
                    <span>Rename</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const target = actionSheetItem;
                      setActionSheetItem(null);
                      handleDelete(target);
                    }}
                    className="w-full text-left px-4 py-3 rounded-xl text-[14.5px] font-medium text-red-600 hover:bg-red-50 flex items-center gap-3 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Delete</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MOVE DESTINATION MODAL ==================== */}
      {moveTarget && (
        <div className="pn-dialog-backdrop fixed inset-0 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleMoveSubmit}
            className="pn-glass-dialog pn-modal-in rounded-3xl w-full max-w-md overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <div className="min-w-0 pr-2">
                <h3 className="text-[17px] font-bold text-gray-900">Move Item</h3>
                <p className="text-[12.5px] text-gray-500 truncate">{moveTarget.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setMoveTarget(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex items-center gap-1 flex-wrap text-[13px] font-medium text-gray-600 bg-[#F5F7FA] px-3 py-2 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setMoveBrowseDir("");
                    loadMoveFolders("");
                  }}
                  className="hover:text-gray-900 cursor-pointer"
                >
                  Root
                </button>
                {moveBreadcrumbs.map((b) => (
                  <React.Fragment key={b.path}>
                    <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
                    <button
                      type="button"
                      onClick={() => {
                        setMoveBrowseDir(b.path);
                        loadMoveFolders(b.path);
                      }}
                      className="hover:text-gray-900 cursor-pointer"
                    >
                      {b.label}
                    </button>
                  </React.Fragment>
                ))}
              </div>

              <div className="border border-gray-200/80 rounded-xl max-h-52 overflow-y-auto divide-y divide-gray-100">
                {moveLoading ? (
                  <div className="p-6 text-center text-[13px] text-gray-500">
                    Loading folders...
                  </div>
                ) : moveFolders.filter((f) => f.path !== moveTarget.path).length === 0 ? (
                  <div className="p-6 text-center text-[13px] text-gray-400">
                    No subfolders here
                  </div>
                ) : (
                  moveFolders
                    .filter((f) => f.path !== moveTarget.path)
                    .map((folder) => (
                      <button
                        key={folder.path}
                        type="button"
                        onClick={() => {
                          setMoveBrowseDir(folder.path);
                          loadMoveFolders(folder.path);
                        }}
                        className="w-full px-3.5 py-2.5 flex items-center justify-between hover:bg-gray-50 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileTypeIcon file={{ ...folder, isDir: true, kind: "folder" }} size="sm" />
                          <span className="text-[13.5px] font-medium text-gray-800 truncate">
                            {categoryForDir(folder.path)?.label || folder.name}
                          </span>
                        </div>
                        <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
                      </button>
                    ))
                )}
              </div>

              {canWrite && (
                <div>
                  <label className="block text-[12px] font-medium text-gray-600 mb-1">
                    Or move into a new folder (optional)
                  </label>
                  <input
                    type="text"
                    value={moveNewFolder}
                    onChange={(e) => setMoveNewFolder(e.target.value)}
                    placeholder="New folder name..."
                    className="w-full h-10 px-3.5 rounded-xl border border-gray-200 focus:border-gray-900 outline-none text-[13.5px]"
                  />
                </div>
              )}
            </div>

            <div className="px-6 py-3.5 bg-white/40 border-t border-gray-200/70 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setMoveTarget(null)}
                className="px-4 py-2 rounded-xl text-[13.5px] font-medium text-gray-600 hover:bg-gray-200/60 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl text-[13.5px] font-semibold bg-[#111827] hover:bg-[#1F2937] text-white cursor-pointer"
              >
                Move Here
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
