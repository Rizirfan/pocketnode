import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowDownUp,
  ArrowUp,
  Check,
  CheckSquare,
  CornerLeftUp,
  Download,
  Edit3,
  Eye,
  FolderInput,
  FolderOpen,
  MoreVertical,
  Share2,
  Star,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { FileTypeIcon } from "@/components/FileIcons";
import { mediaUrl, thumbUrl } from "@/lib/auth";
import { formatBytes, formatRelativeTime } from "@/lib/format";

function GridFileVisual({ item }) {
  const [useFallback, setUseFallback] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setUseFallback(false);
    setFailed(false);
  }, [item?.path, item?.modified]);

  if (!failed && item.kind === "image") {
    return (
      <div className="w-full h-36 sm:h-32 rounded-xl overflow-hidden bg-gray-100 border border-gray-100 relative">
        <img
          src={useFallback ? mediaUrl(item.path) : thumbUrl(item.path, 480, item.modified)}
          alt={item.name}
          loading="lazy"
          onError={() => {
            if (!useFallback) setUseFallback(true);
            else setFailed(true);
          }}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div className="w-full h-36 sm:h-32 rounded-xl bg-[#F8FAFD] border border-gray-100 flex items-center justify-center">
      <FileTypeIcon file={item} size="lg" />
    </div>
  );
}

export function DriveFilesView({
  folders = [],
  files = [],
  layout = "list",
  favoritePaths,
  sharedPaths,
  searchQuery = "",
  loading = false,
  canWrite = false,
  canUpdate = false,
  currentDir = "",
  showBreadcrumbs = false,
  breadcrumbs = [],
  emptyTitle = "This folder is empty",
  emptySubtitle = "Drop files here or click + New to upload",
  onNavigateDir,
  onOpenItem,
  onToggleFavorite,
  onShareItem,
  onRenameItem,
  onMoveItem,
  onDeleteItem,
  onUploadClick,
  onDropFiles,
  onBatchFavorite,
  onBatchMove,
  onBatchDelete,
  onContextMenu,
  onTouchStart,
  onTouchMove,
  onTouchEnd,
}) {
  const [sortBy, setSortBy] = useState("name");
  const [sortAsc, setSortAsc] = useState(true);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState(() => new Set());
  const [dragActive, setDragActive] = useState(false);
  const [openMenuKey, setOpenMenuKey] = useState(null);

  const itemKey = (item) => `${item.isDir ? "d" : "f"}:${item.path}`;

  useEffect(() => {
    setSelectedKeys(new Set());
    setSelectMode(false);
    setOpenMenuKey(null);
  }, [currentDir]);

  useEffect(() => {
    const close = () => setOpenMenuKey(null);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  const displayedItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const cmp = (a, b) => {
      let res = 0;
      if (sortBy === "size") {
        res = (a.size || 0) - (b.size || 0);
      } else if (sortBy === "modified") {
        res = (a.modified || 0) - (b.modified || 0);
      } else {
        res = (a.name || "").localeCompare(b.name || "");
      }
      return sortAsc ? res : -res;
    };

    const sortedFolders = [...folders]
      .filter((f) => !q || (f.name || "").toLowerCase().includes(q))
      .sort(cmp);
    const sortedFiles = [...files]
      .filter((f) => !q || (f.name || "").toLowerCase().includes(q))
      .sort(cmp);

    return [...sortedFolders, ...sortedFiles];
  }, [folders, files, searchQuery, sortBy, sortAsc]);

  const selectedItems = useMemo(
    () => displayedItems.filter((item) => selectedKeys.has(itemKey(item))),
    [displayedItems, selectedKeys]
  );

  const toggleSelect = (item) => {
    const key = itemKey(item);
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleSort = (col) => {
    if (sortBy === col) {
      setSortAsc((v) => !v);
    } else {
      setSortBy(col);
      setSortAsc(col === "name");
    }
  };

  const handleDragOver = (e) => {
    if (!canWrite || !onDropFiles) return;
    e.preventDefault();
    setDragActive(true);
  };

  const handleDragLeave = (e) => {
    if (!canWrite || !onDropFiles) return;
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setDragActive(false);
  };

  const handleDrop = (e) => {
    if (!canWrite || !onDropFiles) return;
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer?.files?.length) {
      onDropFiles(e.dataTransfer.files);
    }
  };

  const renderMenu = (item, key) => (
    <div
      onClick={(e) => e.stopPropagation()}
      className="absolute right-2 top-9 w-48 bg-white rounded-xl shadow-xl border border-gray-200 py-1.5 z-40"
    >
      <button
        type="button"
        onClick={() => {
          setOpenMenuKey(null);
          onOpenItem?.(item);
        }}
        className="w-full text-left px-3.5 py-2 text-[13px] text-gray-700 hover:bg-gray-50 flex items-center gap-2.5 cursor-pointer"
      >
        <Eye className="w-4 h-4 text-gray-500" />
        <span>{item.isDir ? "Open" : "Preview"}</span>
      </button>

      {!item.isDir && (
        <a
          href={mediaUrl(item.path, { download: true })}
          download={item.name}
          onClick={() => setOpenMenuKey(null)}
          className="w-full text-left px-3.5 py-2 text-[13px] text-gray-700 hover:bg-gray-50 flex items-center gap-2.5"
        >
          <Download className="w-4 h-4 text-[#1A73E8]" />
          <span>Download</span>
        </a>
      )}

      {canUpdate && onShareItem && (
        <button
          type="button"
          onClick={() => {
            setOpenMenuKey(null);
            onShareItem(item);
          }}
          className="w-full text-left px-3.5 py-2 text-[13px] text-gray-700 hover:bg-gray-50 flex items-center gap-2.5 cursor-pointer"
        >
          <Share2 className="w-4 h-4 text-[#1A73E8]" />
          <span>Share</span>
        </button>
      )}

      {canUpdate && onToggleFavorite && (
        <button
          type="button"
          onClick={() => {
            setOpenMenuKey(null);
            onToggleFavorite(item);
          }}
          className="w-full text-left px-3.5 py-2 text-[13px] text-gray-700 hover:bg-gray-50 flex items-center gap-2.5 cursor-pointer"
        >
          <Star
            className={`w-4 h-4 ${
              favoritePaths?.has(item.path) ? "text-amber-400 fill-amber-400" : "text-gray-500"
            }`}
          />
          <span>{favoritePaths?.has(item.path) ? "Remove from Starred" : "Add to Starred"}</span>
        </button>
      )}

      {canUpdate && (
        <>
          <div className="my-1 border-t border-gray-100" />
          {onMoveItem && (
            <button
              type="button"
              onClick={() => {
                setOpenMenuKey(null);
                onMoveItem(item);
              }}
              className="w-full text-left px-3.5 py-2 text-[13px] text-gray-700 hover:bg-gray-50 flex items-center gap-2.5 cursor-pointer"
            >
              <FolderInput className="w-4 h-4 text-gray-500" />
              <span>Move to</span>
            </button>
          )}
          {onRenameItem && (
            <button
              type="button"
              onClick={() => {
                setOpenMenuKey(null);
                onRenameItem(item);
              }}
              className="w-full text-left px-3.5 py-2 text-[13px] text-gray-700 hover:bg-gray-50 flex items-center gap-2.5 cursor-pointer"
            >
              <Edit3 className="w-4 h-4 text-gray-500" />
              <span>Rename</span>
            </button>
          )}
          {onDeleteItem && (
            <button
              type="button"
              onClick={() => {
                setOpenMenuKey(null);
                onDeleteItem(item);
              }}
              className="w-full text-left px-3.5 py-2 text-[13px] text-red-600 hover:bg-red-50 flex items-center gap-2.5 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Move to Trash</span>
            </button>
          )}
        </>
      )}
    </div>
  );

  const folderItems = displayedItems.filter((i) => i.isDir);
  const fileItems = displayedItems.filter((i) => !i.isDir);

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`relative rounded-xl transition-all ${
        dragActive ? "ring-2 ring-[#1A73E8] bg-[#E8F0FE]/30 p-2" : ""
      }`}
    >
      {dragActive && (
        <div className="mb-3 rounded-xl bg-[#E8F0FE] border border-[#1A73E8]/30 px-4 py-2.5 flex items-center gap-2 text-[13.5px] font-medium text-[#1A73E8]">
          <Upload className="w-4 h-4" />
          <span>Drop files to upload to {currentDir || "My Storage"}</span>
        </div>
      )}

      {/* Subfolder Breadcrumb Bar */}
      {showBreadcrumbs && currentDir && (
        <div className="mb-3 flex items-center flex-wrap gap-1 text-[13px] text-gray-600">
          <button
            type="button"
            onClick={() => onNavigateDir?.("")}
            className="px-2 py-1 rounded-lg hover:bg-gray-100 hover:text-[#1A73E8] font-medium cursor-pointer"
          >
            My Storage
          </button>
          {breadcrumbs.map((b) => (
            <React.Fragment key={b.path}>
              <span className="text-gray-400">/</span>
              <button
                type="button"
                onClick={() => onNavigateDir?.(b.path)}
                className="px-2 py-1 rounded-lg hover:bg-gray-100 hover:text-[#1A73E8] font-medium cursor-pointer"
              >
                {b.label}
              </button>
            </React.Fragment>
          ))}
          <button
            type="button"
            onClick={() => {
              const parts = currentDir.split("/").filter(Boolean);
              parts.pop();
              onNavigateDir?.(parts.join("/"));
            }}
            className="ml-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[12.5px] text-gray-600 hover:bg-gray-100 cursor-pointer"
          >
            <CornerLeftUp className="w-3.5 h-3.5" />
            <span>Up</span>
          </button>
        </div>
      )}

      {/* Multi-select Batch Bar */}
      {(selectMode || selectedItems.length > 0) && (
        <div className="mb-3 px-3.5 py-2.5 rounded-xl bg-[#E8F0FE] border border-[#1A73E8]/25 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#1A73E8]">
            <CheckSquare className="w-4 h-4" />
            <span>{selectedItems.length} selected</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {onBatchFavorite && (
              <button
                type="button"
                disabled={!selectedItems.length}
                onClick={() => onBatchFavorite(selectedItems)}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-gray-50 disabled:opacity-50 text-[12.5px] font-medium text-gray-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Star className="w-3.5 h-3.5 text-amber-500" />
                <span>Star</span>
              </button>
            )}
            {onBatchMove && (
              <button
                type="button"
                disabled={!selectedItems.length}
                onClick={() => onBatchMove(selectedItems)}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-gray-50 disabled:opacity-50 text-[12.5px] font-medium text-gray-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FolderInput className="w-3.5 h-3.5 text-[#1A73E8]" />
                <span>Move</span>
              </button>
            )}
            {onBatchDelete && (
              <button
                type="button"
                disabled={!selectedItems.length}
                onClick={() => onBatchDelete(selectedItems)}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-red-50 disabled:opacity-50 text-[12.5px] font-medium text-red-600 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Trash</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSelectedKeys(new Set());
                setSelectMode(false);
              }}
              className="p-1.5 rounded-lg text-gray-600 hover:bg-white/80 cursor-pointer"
              aria-label="Clear selection"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-[14px] text-gray-500">Loading files...</div>
      ) : displayedItems.length === 0 ? (
        <div className="py-16 text-center px-4">
          <div className="w-12 h-12 rounded-2xl bg-[#E8F0FE] text-[#1A73E8] flex items-center justify-center mx-auto mb-3">
            <FolderOpen className="w-6 h-6" />
          </div>
          <div className="text-[15px] font-semibold text-gray-900">
            {searchQuery ? `No results for "${searchQuery}"` : emptyTitle}
          </div>
          <p className="text-[13.5px] text-gray-500 mt-1">{emptySubtitle}</p>
          {canWrite && onUploadClick && !searchQuery && (
            <button
              type="button"
              onClick={onUploadClick}
              className="mt-4 inline-flex items-center gap-2 px-4 h-9 rounded-xl bg-[#1A73E8] hover:bg-[#1557B0] text-white text-[13.5px] font-medium cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Upload Files</span>
            </button>
          )}
        </div>
      ) : layout === "list" ? (
        <div className="overflow-visible">
          {/* Desktop Table Header (matches mockup: Name | Modified | Size) */}
          <div className="hidden md:grid grid-cols-12 items-center px-3 py-2.5 border-b border-gray-200 text-[12.5px] font-semibold text-gray-600 select-none">
            <div className="col-span-6 flex items-center gap-2">
              {canUpdate && (
                <button
                  type="button"
                  onClick={() => {
                    if (selectedItems.length === displayedItems.length) {
                      setSelectedKeys(new Set());
                      setSelectMode(false);
                    } else {
                      setSelectMode(true);
                      setSelectedKeys(new Set(displayedItems.map(itemKey)));
                    }
                  }}
                  title="Select all"
                  className={`w-4 h-4 rounded border flex items-center justify-center cursor-pointer transition-colors ${
                    selectedItems.length > 0 && selectedItems.length === displayedItems.length
                      ? "bg-[#1A73E8] border-[#1A73E8] text-white"
                      : "border-gray-300 hover:border-[#1A73E8]"
                  }`}
                >
                  {selectedItems.length > 0 && selectedItems.length === displayedItems.length && (
                    <Check className="w-3 h-3" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => toggleSort("name")}
                className="inline-flex items-center gap-1 hover:text-gray-900 cursor-pointer"
              >
                <span>Name</span>
                {sortBy === "name" ? (
                  <ArrowUp
                    className={`w-3.5 h-3.5 transition-transform ${sortAsc ? "" : "rotate-180"}`}
                  />
                ) : (
                  <ArrowDownUp className="w-3 h-3 text-gray-400" />
                )}
              </button>
            </div>
            <div className="col-span-3">
              <button
                type="button"
                onClick={() => toggleSort("modified")}
                className="inline-flex items-center gap-1 hover:text-gray-900 cursor-pointer"
              >
                <span>Modified</span>
                {sortBy === "modified" && (
                  <ArrowUp
                    className={`w-3.5 h-3.5 transition-transform ${sortAsc ? "" : "rotate-180"}`}
                  />
                )}
              </button>
            </div>
            <div className="col-span-2">
              <button
                type="button"
                onClick={() => toggleSort("size")}
                className="inline-flex items-center gap-1 hover:text-gray-900 cursor-pointer"
              >
                <span>Size</span>
                {sortBy === "size" && (
                  <ArrowUp
                    className={`w-3.5 h-3.5 transition-transform ${sortAsc ? "" : "rotate-180"}`}
                  />
                )}
              </button>
            </div>
            <div className="col-span-1 text-right" />
          </div>

          {/* Rows */}
          <div className="divide-y divide-gray-100">
            {displayedItems.map((item) => {
              const key = itemKey(item);
              const selected = selectedKeys.has(key);
              const isStarred = favoritePaths?.has(item.path);
              const isShared = item.shared || sharedPaths?.has(item.path);
              return (
                <div
                  key={key}
                  onClick={() => (selectMode ? toggleSelect(item) : onOpenItem?.(item))}
                  onContextMenu={(e) => onContextMenu?.(e, item)}
                  onTouchStart={(e) => onTouchStart?.(e, item)}
                  onTouchMove={onTouchMove}
                  onTouchEnd={onTouchEnd}
                  onTouchCancel={onTouchEnd}
                  className={`group grid grid-cols-12 items-center px-2.5 sm:px-3 py-3.5 md:py-3 rounded-lg transition-colors cursor-pointer select-none ${
                    selected ? "bg-[#E8F0FE]/60" : "hover:bg-[#F3F6FC]"
                  }`}
                >
                  {/* Name + Icon */}
                  <div className="col-span-11 md:col-span-6 flex items-center gap-3 min-w-0 pr-2">
                    {canUpdate && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectMode(true);
                          toggleSelect(item);
                        }}
                        aria-label={`Select ${item.name}`}
                        className={`hidden md:flex w-4 h-4 rounded border items-center justify-center shrink-0 cursor-pointer transition-opacity ${
                          selected
                            ? "bg-[#1A73E8] border-[#1A73E8] text-white opacity-100"
                            : "border-gray-300 opacity-0 group-hover:opacity-100"
                        }`}
                      >
                        {selected && <Check className="w-3 h-3" />}
                      </button>
                    )}

                    <FileTypeIcon file={item} />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[15px] md:text-[14px] font-medium text-gray-900 truncate">
                          {item.name}
                        </span>
                        {isStarred && (
                          <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400 shrink-0" />
                        )}
                        {isShared && (
                          <Users
                            className="w-3.5 h-3.5 text-[#1A73E8] shrink-0"
                            title="Shared"
                          />
                        )}
                      </div>
                      <div className="md:hidden text-[12px] text-gray-500 truncate mt-0.5">
                        {formatRelativeTime(item.modified)}
                        {!item.isDir ? `, ${formatBytes(item.size)}` : ""}
                        {item.owner ? `, Shared by ${item.owner}` : ""}
                      </div>
                    </div>
                  </div>

                  {/* Modified (Desktop) */}
                  <div className="hidden md:block col-span-3 text-[13px] text-gray-500 truncate pr-2">
                    {item.modified ? formatRelativeTime(item.modified) : "-"}
                  </div>

                  {/* Size (Desktop) */}
                  <div className="hidden md:block col-span-2 text-[13px] text-gray-500 truncate">
                    {item.isDir ? "-" : formatBytes(item.size)}
                  </div>

                  {/* Action Menu */}
                  <div className="col-span-1 flex items-center justify-end relative">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenMenuKey((prev) => (prev === key ? null : key));
                      }}
                      className="p-1.5 rounded-full text-gray-500 hover:text-gray-900 hover:bg-gray-200/70 cursor-pointer"
                      aria-label={`Actions for ${item.name}`}
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>
                    {openMenuKey === key && renderMenu(item, key)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Grid View */
        <div className="space-y-6">
          {folderItems.length > 0 && (
            <div>
              <h3 className="text-[12.5px] font-semibold text-gray-500 uppercase tracking-wider mb-2.5">
                Folders
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {folderItems.map((item) => {
                  const key = itemKey(item);
                  const selected = selectedKeys.has(key);
                  return (
                    <div
                      key={key}
                      onClick={() => (selectMode ? toggleSelect(item) : onOpenItem?.(item))}
                      onContextMenu={(e) => onContextMenu?.(e, item)}
                      onTouchStart={(e) => onTouchStart?.(e, item)}
                      onTouchMove={onTouchMove}
                      onTouchEnd={onTouchEnd}
                      onTouchCancel={onTouchEnd}
                      className={`group relative rounded-xl border px-3.5 py-3 flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                        selected
                          ? "bg-[#E8F0FE] border-[#1A73E8]/40"
                          : "bg-[#F8FAFD] hover:bg-[#EDF2FA] border-gray-200/80"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <FileTypeIcon file={item} />
                        <div className="min-w-0">
                          <div className="text-[14px] font-medium text-gray-900 truncate">
                            {item.name}
                          </div>
                          <div className="text-[11.5px] text-gray-500 truncate">
                            {item.modified ? formatRelativeTime(item.modified) : "Folder"}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenMenuKey((prev) => (prev === key ? null : key));
                        }}
                        className="p-1.5 rounded-full text-gray-500 hover:bg-white/80 cursor-pointer shrink-0"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                      {openMenuKey === key && renderMenu(item, key)}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {fileItems.length > 0 && (
            <div>
              {folderItems.length > 0 && (
                <h3 className="text-[12.5px] font-semibold text-gray-500 uppercase tracking-wider mb-2.5">
                  Files
                </h3>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5">
                {fileItems.map((item) => {
                  const key = itemKey(item);
                  const selected = selectedKeys.has(key);
                  const isStarred = favoritePaths?.has(item.path);
                  return (
                    <div
                      key={key}
                      onClick={() => (selectMode ? toggleSelect(item) : onOpenItem?.(item))}
                      onContextMenu={(e) => onContextMenu?.(e, item)}
                      onTouchStart={(e) => onTouchStart?.(e, item)}
                      onTouchMove={onTouchMove}
                      onTouchEnd={onTouchEnd}
                      onTouchCancel={onTouchEnd}
                      className={`group relative rounded-2xl border p-2.5 flex flex-col justify-between gap-2.5 cursor-pointer transition-all ${
                        selected
                          ? "bg-[#E8F0FE]/60 border-[#1A73E8]/50"
                          : "bg-white hover:bg-[#F8FAFD] border-gray-200/90 hover:border-gray-300"
                      }`}
                    >
                      <GridFileVisual item={item} />
                      <div className="flex items-start justify-between gap-1.5 px-0.5">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1 min-w-0">
                            <span className="text-[13.5px] font-medium text-gray-900 truncate">
                              {item.name}
                            </span>
                            {isStarred && (
                              <Star className="w-3 h-3 text-amber-400 fill-amber-400 shrink-0" />
                            )}
                          </div>
                          <div className="text-[11.5px] text-gray-500 truncate mt-0.5">
                            {formatBytes(item.size)}, {formatRelativeTime(item.modified)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMenuKey((prev) => (prev === key ? null : key));
                          }}
                          className="p-1 rounded-full text-gray-500 hover:bg-gray-200/70 cursor-pointer shrink-0"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                      </div>
                      {openMenuKey === key && renderMenu(item, key)}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
