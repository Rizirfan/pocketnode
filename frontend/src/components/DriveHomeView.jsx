import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Clock,
  HardDrive,
  Image as ImageIcon,
  Star,
} from "lucide-react";
import { FileTypeIcon } from "@/components/FileIcons";
import { MEDIA_CATEGORIES, categoryForFolderItem } from "@/lib/categories";
import { formatBytes, formatRelativeTime, formatStorageGb } from "@/lib/format";

function SectionTitle({ children, actionLabel, onAction }) {
  return (
    <div className="flex items-center justify-between mb-2.5">
      <h3 className="text-[13px] font-semibold text-gray-700">{children}</h3>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="inline-flex items-center gap-1 text-[12.5px] font-medium text-gray-700 hover:text-gray-900 cursor-pointer"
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
    <div className="pn-neu-card rounded-2xl overflow-hidden">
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
              className="group grid grid-cols-12 items-center px-2.5 sm:px-3 py-3.5 md:py-3 rounded-lg transition-colors cursor-pointer select-none hover:bg-[#F3F6FC]"
            >
              <div className="col-span-11 md:col-span-6 flex items-center gap-3 min-w-0 pr-2">
                <FileTypeIcon file={item} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[15px] md:text-[14px] font-medium text-gray-900 truncate">{item.name}</span>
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
  onOpenFolder,
  onOpenFile,
  onNavigateTab,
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

  // Category folders that actually exist at the media root (auto-created by
  // the server), in canonical order, plus the remaining custom folders.
  const { existingCategories, customFolders } = useMemo(() => {
    const byId = new Map();
    for (const folder of folders) {
      const cat = categoryForFolderItem(folder);
      if (cat && !byId.has(cat.id)) byId.set(cat.id, folder);
    }
    return {
      existingCategories: MEDIA_CATEGORIES.filter((c) => byId.has(c.id)).map((c) => ({ ...c, folder: byId.get(c.id) })),
      customFolders: folders.filter((f) => !categoryForFolderItem(f)),
    };
  }, [folders]);

  const categoryCount = (id) => {
    if (id === "photos") return counts.image || 0;
    if (id === "videos") return counts.video || 0;
    if (id === "music") return counts.audio || 0;
    return 0;
  };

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
      className={dragActive ? "ring-2 ring-gray-900 bg-gray-900/5 rounded-2xl p-2" : ""}
    >
      {/* Greeting + storage */}
      <div className="grid gap-3 sm:grid-cols-3 mb-6">
        <div className="sm:col-span-3 pn-neu-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center gap-1.5 text-[13px] font-semibold text-gray-800">
            <HardDrive className="w-4 h-4 text-gray-800" /> Storage
          </div>
          {storage?.total_bytes ? (
            <>
              <p className="text-[13px] text-gray-500 mt-1.5">
                {formatStorageGb(storage.used_bytes)} of {formatStorageGb(storage.total_bytes)} used
              </p>
              <div className="pn-neu-inset mt-2 h-2.5 rounded-full overflow-hidden p-[1px]">
                <div className="h-full rounded-full bg-[#111827] transition-all" style={{ width: `${storagePct}%` }} />
              </div>
              <p className="text-[11.5px] text-gray-400 mt-1.5">
                {storagePct}% used, {formatBytes(storage.free_bytes || 0)} free
              </p>
            </>
          ) : (
            <p className="text-[13px] text-gray-500 mt-1.5">{loading ? "Loading..." : "Storage info unavailable"}</p>
          )}
          {(counts.image || counts.video || counts.audio) ? (
            <div className="flex flex-wrap gap-1.5 mt-3 text-[11.5px]">
              {counts.image ? <button type="button" onClick={() => onNavigateTab?.("Photos")} className="pn-neu-tile px-2.5 py-1 rounded-lg text-gray-800 font-semibold cursor-pointer">{counts.image} photos</button> : null}
              {counts.video ? (existingCategories.some((c) => c.id === "videos") ? <button type="button" onClick={() => onOpenFolder?.("videos")} className="pn-neu-tile px-2.5 py-1 rounded-lg text-gray-800 font-semibold cursor-pointer">{counts.video} videos</button> : <span className="pn-neu-inset px-2.5 py-1 rounded-lg text-gray-600 font-semibold">{counts.video} videos</span>) : null}
              {counts.audio ? (existingCategories.some((c) => c.id === "music") ? <button type="button" onClick={() => onOpenFolder?.("music")} className="pn-neu-tile px-2.5 py-1 rounded-lg text-gray-800 font-semibold cursor-pointer">{counts.audio} songs</button> : <span className="pn-neu-inset px-2.5 py-1 rounded-lg text-gray-600 font-semibold">{counts.audio} songs</span>) : null}
              {stats?.favorites ? <button type="button" onClick={() => onNavigateTab?.("Starred")} className="pn-neu-tile px-2.5 py-1 rounded-lg text-gray-800 font-semibold cursor-pointer">{stats.favorites} starred</button> : null}
            </div>
          ) : null}
        </div>
      </div>

      {loading ? (
        <p className="py-14 text-center text-[14px] text-gray-500">Loading your drive...</p>
      ) : (
        <>
          {/* Categories — auto-sorted media folders (mobile already renders Categories at the top of Home) */}
          {existingCategories.length > 0 && (
            <section className="hidden lg:block mb-6">
              <SectionTitle actionLabel="See all in My Files" onAction={() => onNavigateTab?.("My Files")}>
                Categories
              </SectionTitle>
              <div className="flex flex-nowrap items-stretch justify-center gap-3.5 overflow-x-auto no-scrollbar py-2 px-1 -mx-1">
                {existingCategories.map((cat) => {
                  const Icon = cat.icon;
                  const count = categoryCount(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => onOpenFolder?.(cat.folder.path)}
                      onContextMenu={(e) => onContextMenu?.(e, cat.folder)}
                      onTouchStart={(e) => onTouchStart?.(e, cat.folder)}
                      onTouchMove={onTouchMove}
                      onTouchEnd={onTouchEnd}
                      onTouchCancel={onTouchEnd}
                      className="pn-neu-tile shrink-0 snap-start w-[104px] sm:w-[172px] lg:flex-1 lg:w-auto lg:min-w-[148px] flex flex-col items-center text-center sm:flex-row sm:items-center sm:text-left gap-2 sm:gap-3 rounded-2xl px-2.5 py-3.5 sm:px-3.5 sm:py-3 cursor-pointer"
                      title={`${cat.label}: ${cat.formats}`}
                    >
                      <span className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${cat.tile}`}>
                        <Icon className="w-5 h-5" />
                      </span>
                      <span className="min-w-0 w-full sm:flex-1">
                        <span className="flex items-center justify-center sm:justify-start gap-1">
                          <span className="text-[12.5px] sm:text-[14px] font-semibold text-gray-900 truncate">{cat.label}</span>
                          {count > 0 && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-gray-100 border border-gray-200/80 text-gray-600 shrink-0">{count}</span>
                          )}
                        </span>
                        <span className="hidden sm:block text-[11px] text-gray-500 truncate mt-0.5">{cat.formats}</span>
                      </span>
                      <ArrowRight className="hidden sm:block w-4 h-4 text-gray-300 shrink-0" />
                    </button>
                  );
                })}
              </div>
              <p className="text-[11.5px] text-gray-400 mt-2">
                Files uploaded to My Files root are sorted into these folders automatically.
              </p>
            </section>
          )}

          {/* Folders (custom, excluding category folders shown above) */}
          <section className="mb-6">
            <SectionTitle actionLabel={customFolders.length ? "See all in My Files" : null} onAction={() => onNavigateTab?.("My Files")}>
              Folders
            </SectionTitle>
            {customFolders.length === 0 ? (
              <p className="text-[13.5px] text-gray-500 bg-white/70 border border-dashed border-gray-200 rounded-2xl px-4 py-6 text-center">
                No folders.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {customFolders.slice(0, 8).map((folder) => (
                  <button
                    key={folder.path}
                    type="button"
                    onClick={() => onOpenFolder?.(folder.path)}
                    onContextMenu={(e) => onContextMenu?.(e, folder)}
                    onTouchStart={(e) => onTouchStart?.(e, folder)}
                    onTouchMove={onTouchMove}
                    onTouchEnd={onTouchEnd}
                    onTouchCancel={onTouchEnd}
                    className="pn-neu-tile flex items-center gap-3.5 rounded-2xl px-4 py-3.5 text-left cursor-pointer min-w-0"
                  >
                    <FileTypeIcon file={folder} size="lg" />
                    <span className="min-w-0">
                      <span className="block text-[15px] font-medium text-gray-900 truncate">{folder.name}</span>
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
                <span className="inline-flex items-center gap-1.5"><Star className="w-4 h-4 text-gray-700 fill-gray-700" /> Starred</span>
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
