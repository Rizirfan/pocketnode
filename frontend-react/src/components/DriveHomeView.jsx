import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Clock,
  Folder,
  HardDrive,
  Image as ImageIcon,
  Star,
} from "lucide-react";
import { FileTypeIcon } from "@/components/FileIcons";
import { formatBytes, formatRelativeTime, formatStorageGb } from "@/lib/format";

function SectionTitle({ children, actionLabel, onAction }) {
  return (
    <div className="flex items-center justify-between mb-2.5">
      <h3 className="text-[13px] font-semibold text-gray-700">{children}</h3>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#1A73E8] hover:text-[#1557B0] cursor-pointer"
        >
          {actionLabel} <ArrowRight className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

// Full-width file list rows matching the My Files (DriveFilesView) list UI:
// file icon, name, modified, size. Used for Home's Recent / Starred
// (Folders on Home uses a 2-column grid).
function FileRows({ items = [], favoritePaths, onOpenItem, onContextMenu, onTouchStart, onTouchMove, onTouchEnd }) {
  return (
    <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
      <div className="hidden md:grid grid-cols-12 items-center px-3 py-2.5 border-b border-gray-200 text-[12.5px] font-semibold text-gray-600 select-none">
        <div className="col-span-6">Name</div>
        <div className="col-span-3">Modified</div>
        <div className="col-span-2">Size</div>
        <div className="col-span-1" />
      </div>
      <div className="divide-y divide-gray-100">
        {items.map((item) => {
          const isDir = item.isDir || item.kind === "folder";
          const isStarred = !isDir && favoritePaths?.has(item.path);
          return (
            <div
              key={item.path}
              onClick={() => onOpenItem?.(item)}
              onContextMenu={(e) => onContextMenu?.(e, item)}
              onTouchStart={(e) => onTouchStart?.(e, item)}
              onTouchMove={onTouchMove}
              onTouchEnd={onTouchEnd}
              onTouchCancel={onTouchEnd}
              className="group grid grid-cols-12 items-center px-2 sm:px-3 py-2.5 md:py-3 rounded-lg transition-colors cursor-pointer select-none hover:bg-[#F3F6FC]"
            >
              <div className="col-span-11 md:col-span-6 flex items-center gap-3 min-w-0 pr-2">
                <FileTypeIcon file={item} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[14px] font-medium text-gray-900 truncate">{item.name}</span>
                    {isStarred && <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400 shrink-0" />}
                  </div>
                  <div className="md:hidden text-[12px] text-gray-500 truncate mt-0.5">
                    {item.modified ? formatRelativeTime(item.modified) : "Folder"}
                    {!isDir && item.size ? `, ${formatBytes(item.size)}` : ""}
                  </div>
                </div>
              </div>
              <div className="hidden md:block col-span-3 text-[13px] text-gray-500 truncate pr-2">
                {item.modified ? formatRelativeTime(item.modified) : "-"}
              </div>
              <div className="hidden md:block col-span-2 text-[13px] text-gray-500 truncate">
                {isDir ? "-" : formatBytes(item.size || 0)}
              </div>
              <div className="col-span-1" />
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function DriveHomeView({
  storage,
  stats,
  folders = [],
  files = [],
  recentItems = [],
  starredItems = [],
  favoritePaths,
  searchQuery = "",
  loading = false,
  canWrite = false,
  canUpdate = false,
  onOpenFolder,
  onOpenFile,
  onNavigateTab,
  onToggleFavorite,
  onDropFiles,
  onContextMenu,
  onTouchStart,
  onTouchMove,
  onTouchEnd,
}) {
  const [dragActive, setDragActive] = useState(false);
  const counts = stats?.counts || {};
  const storagePct = storage?.total_bytes
    ? Math.min(100, Math.round((storage.used_bytes / storage.total_bytes) * 100))
    : 0;

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;
    const pool = new Map();
    for (const item of [...folders, ...files, ...recentItems, ...starredItems]) {
      if ((item.name || "").toLowerCase().includes(q)) pool.set(item.path, item);
    }
    return [...pool.values()].sort((a, b) => Number(Boolean(b.isDir || a.kind === "folder")) - Number(Boolean(a.isDir || b.kind === "folder")));
  }, [searchQuery, folders, files, recentItems, starredItems]);

  const recent = useMemo(
    () => [...recentItems].sort((a, b) => (b.modified || 0) - (a.modified || 0)).slice(0, 10),
    [recentItems]
  );
  const starred = useMemo(() => starredItems.slice(0, 8), [starredItems]);

  const handleDrop = (e) => {
    if (!canWrite || !onDropFiles) return;
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer?.files?.length) onDropFiles(e.dataTransfer.files);
  };

  const openItem = (item) => {
    if (item.isDir || item.kind === "folder") onOpenFolder?.(item.path);
    else onOpenFile?.(item);
  };

  if (searchResults) {
    return (
      <div>
        <SectionTitle>
          {searchResults.length} result{searchResults.length === 1 ? "" : "s"} for "{searchQuery}"
        </SectionTitle>
        {searchResults.length === 0 ? (
          <p className="py-12 text-center text-[14px] text-gray-500">No matching files or folders.</p>
        ) : (
          <div className="divide-y divide-gray-100 bg-white border border-gray-200 rounded-2xl px-2 sm:px-3 py-1">
            {searchResults.map((item) => (
              <div
                key={item.path}
                onClick={() => openItem(item)}
                onContextMenu={(e) => onContextMenu?.(e, item)}
                onTouchStart={(e) => onTouchStart?.(e, item)}
                onTouchMove={onTouchMove}
                onTouchEnd={onTouchEnd}
                onTouchCancel={onTouchEnd}
                className="flex items-center gap-3 px-2 py-3 rounded-lg hover:bg-[#F8FAFC] cursor-pointer select-none"
              >
                <FileTypeIcon file={item} />
                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-medium text-gray-900 truncate">{item.name}</div>
                  <div className="text-[12px] text-gray-500 truncate">
                    {item.path}
                    {item.isDir || item.kind === "folder" ? "" : `, ${formatBytes(item.size)}, ${formatRelativeTime(item.modified)}`}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      onDragOver={(e) => { if (canWrite && onDropFiles) { e.preventDefault(); setDragActive(true); } }}
      onDragLeave={() => setDragActive(false)}
      onDrop={handleDrop}
      className={dragActive ? "ring-2 ring-[#1A73E8] bg-[#E8F0FE]/30 rounded-2xl p-2" : ""}
    >
      {/* Greeting + storage */}
      <div className="grid gap-3 sm:grid-cols-3 mb-6">
        <div className="sm:col-span-3 bg-white border border-gray-200 rounded-2xl shadow-xs p-4 sm:p-5">
          <div className="flex items-center gap-1.5 text-[13px] font-semibold text-gray-800">
            <HardDrive className="w-4 h-4 text-[#1A73E8]" /> Storage
          </div>
          {storage?.total_bytes ? (
            <>
              <p className="text-[13px] text-gray-500 mt-1.5">
                {formatStorageGb(storage.used_bytes)} of {formatStorageGb(storage.total_bytes)} used
              </p>
              <div className="mt-2 h-2 rounded-full bg-gray-200 overflow-hidden">
                <div className="h-full rounded-full bg-[#1A73E8] transition-all" style={{ width: `${storagePct}%` }} />
              </div>
              <p className="text-[11.5px] text-gray-400 mt-1.5">
                {storagePct}% used, {formatBytes(storage.free_bytes || 0)} free
              </p>
            </>
          ) : (
            <p className="text-[13px] text-gray-500 mt-1.5">{loading ? "Loading..." : "Storage info unavailable"}</p>
          )}
          {(counts.image || counts.video) ? (
            <div className="flex flex-wrap gap-1.5 mt-3 text-[11.5px]">
              {counts.image ? <button type="button" onClick={() => onNavigateTab?.("Photos")} className="px-2.5 py-1 rounded-md bg-[#E8F0FE] text-[#1A73E8] font-semibold cursor-pointer">{counts.image} photos</button> : null}
              {counts.video ? <span className="px-2.5 py-1 rounded-md bg-slate-100 text-gray-600 font-semibold">{counts.video} videos</span> : null}
              {stats?.favorites ? <button type="button" onClick={() => onNavigateTab?.("Starred")} className="px-2.5 py-1 rounded-md bg-amber-50 text-amber-600 font-semibold cursor-pointer">{stats.favorites} starred</button> : null}
            </div>
          ) : null}
        </div>
      </div>

      {loading ? (
        <p className="py-14 text-center text-[14px] text-gray-500">Loading your drive...</p>
      ) : (
        <>
          {/* Folders */}
          <section className="mb-6">
            <SectionTitle actionLabel={folders.length ? "See all in My Files" : null} onAction={() => onNavigateTab?.("My Files")}>
              Folders
            </SectionTitle>
            {folders.length === 0 ? (
              <p className="text-[13.5px] text-gray-500 bg-white/70 border border-dashed border-gray-200 rounded-2xl px-4 py-6 text-center">
                No folders.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {folders.slice(0, 8).map((folder) => (
                  <button
                    key={folder.path}
                    type="button"
                    onClick={() => onOpenFolder?.(folder.path)}
                    onContextMenu={(e) => onContextMenu?.(e, folder)}
                    onTouchStart={(e) => onTouchStart?.(e, folder)}
                    onTouchMove={onTouchMove}
                    onTouchEnd={onTouchEnd}
                    onTouchCancel={onTouchEnd}
                    className="flex items-center gap-3 rounded-2xl border border-gray-200/80 bg-[#F8FAFD] hover:bg-[#EDF2FA] px-3.5 py-3 text-left cursor-pointer transition min-w-0"
                  >
                    <Folder className="w-7 h-7 text-[#1A73E8] shrink-0" fill="#1A73E8" />
                    <span className="min-w-0">
                      <span className="block text-[14px] font-medium text-gray-900 truncate">{folder.name}</span>
                      <span className="block text-[11.5px] text-gray-500">{folder.modified ? formatRelativeTime(folder.modified) : "Folder"}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Recent */}
          <section className="mb-6">
            <SectionTitle actionLabel={recent.length ? "Recent" : null} onAction={() => onNavigateTab?.("Recent")}>
              <span className="inline-flex items-center gap-1.5"><Clock className="w-4 h-4 text-gray-400" /> Recent</span>
            </SectionTitle>
            {recent.length === 0 ? (
              <p className="text-[13.5px] text-gray-500 bg-white/70 border border-dashed border-gray-200 rounded-2xl px-4 py-6 text-center">
                <ImageIcon className="w-6 h-6 mx-auto mb-2 text-gray-300" />
                No recent files.
              </p>
            ) : (
              <FileRows
                items={recent}
                favoritePaths={favoritePaths}
                onOpenItem={openItem}
                onContextMenu={onContextMenu}
                onTouchStart={onTouchStart}
                onTouchMove={onTouchMove}
                onTouchEnd={onTouchEnd}
              />
            )}
          </section>

          {/* Starred */}
          {starred.length > 0 && (
            <section>
              <SectionTitle actionLabel="Starred" onAction={() => onNavigateTab?.("Starred")}>
                <span className="inline-flex items-center gap-1.5"><Star className="w-4 h-4 text-amber-400 fill-amber-400" /> Starred</span>
              </SectionTitle>
              <FileRows
                items={starred}
                favoritePaths={favoritePaths}
                onOpenItem={openItem}
                onContextMenu={onContextMenu}
                onTouchStart={onTouchStart}
                onTouchMove={onTouchMove}
                onTouchEnd={onTouchEnd}
              />
            </section>
          )}
        </>
      )}
    </div>
  );
}
