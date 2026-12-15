import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  FolderInput,
  Image as ImageIcon,
  LoaderCircle,
  Play,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { mediaUrl, thumbUrl } from "@/lib/auth";

/**
 * Google Photos (classic timeline) layout:
 *  - plain justified rows with no card wrapper and minimal padding —
 *    every row shares one height and each photo keeps its original
 *    aspect ratio (no cropping),
 *  - photos have no individual cards/borders,
 *  - photos grouped by day with a date header,
 *  - clicking a photo opens it; selection is via the hover checkbox only.
 */

const ROW_GAP = 4;

function aspectOf(photo) {
  return photo.width && photo.height ? photo.width / photo.height : 1;
}

function targetRowHeight(containerWidth) {
  if (containerWidth < 640) return 150;
  if (containerWidth < 1024) return 185;
  return 225;
}

/** Split items into justified rows that exactly fill the container width. */
function buildRows(items, containerWidth, rowTarget) {
  const rows = [];
  let current = [];
  let aspectSum = 0;

  const finish = (final) => {
    if (!current.length) return;
    const gaps = ROW_GAP * (current.length - 1);
    const height = final
      ? rowTarget
      : (containerWidth - gaps) / aspectSum;
    rows.push({
      height,
      items: current.map((photo) => ({
        photo,
        width: Math.max(0, aspectOf(photo) * height - 0.5),
      })),
    });
    current = [];
    aspectSum = 0;
  };

  for (const photo of items) {
    current.push(photo);
    aspectSum += aspectOf(photo);
    const gaps = ROW_GAP * (current.length - 1);
    const heightAtTarget = ((containerWidth - gaps) / aspectSum);
    if (heightAtTarget <= rowTarget) finish(false);
  }
  finish(true);
  return rows;
}

function dayKey(tsSeconds) {
  const d = new Date(tsSeconds * 1000);
  return Number.isNaN(d.getTime()) ? "unknown" : d.toDateString();
}

function dayLabel(tsSeconds) {
  const d = new Date(tsSeconds * 1000);
  if (Number.isNaN(d.getTime())) return "Unknown date";
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function PhotoTile({
  photo,
  width,
  height,
  selected,
  showCheckbox,
  anySelected,
  onOpen,
  onToggleSelect,
  onContextMenu,
  onTouchStart,
  onTouchMove,
  onTouchEnd,
}) {
  const [useFallback, setUseFallback] = useState(false);
  const [failed, setFailed] = useState(false);
  const isVideo = photo.kind === "video";

  useEffect(() => {
    setUseFallback(false);
    setFailed(false);
  }, [photo?.path, photo?.modified]);

  const imgSrc = useFallback
    ? mediaUrl(photo.path)
    : thumbUrl(photo.path, 720, photo.modified);

  return (
    <div
      onClick={() => onOpen?.(photo)}
      onContextMenu={(e) => onContextMenu?.(e, photo)}
      onTouchStart={(e) => onTouchStart?.(e, photo)}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
      style={{ width, height }}
      className="group relative shrink-0 overflow-hidden bg-gray-100 cursor-pointer select-none"
      title={photo.name}
    >
      {!failed ? (
        <img
          src={imgSrc}
          alt={photo.name}
          loading="lazy"
          onError={() => {
            if (!useFallback && !isVideo) setUseFallback(true);
            else setFailed(true);
          }}
          className="w-full h-full object-cover block"
          draggable={false}
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-gray-400">
          <ImageIcon className="w-8 h-8" />
        </div>
      )}

      {isVideo && (
        <span className="absolute bottom-1.5 right-1.5 text-white drop-shadow">
          <Play className="w-4 h-4 fill-white" />
        </span>
      )}

      {showCheckbox && (
        <span
          role="checkbox"
          aria-checked={selected}
          aria-label={selected ? `Deselect ${photo.name}` : `Select ${photo.name}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleSelect?.(photo);
          }}
          className={`absolute top-2 left-2 w-5 h-5 rounded-full border flex items-center justify-center transition cursor-pointer ${
            selected
              ? "bg-[#1A73E8] border-[#1A73E8] text-white"
              : `bg-black/25 border-white text-transparent ${
                  anySelected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                }`
          }`}
        >
          <Check className="w-3.5 h-3.5" />
        </span>
      )}

      {selected && <span className="absolute inset-0 bg-[#1A73E8]/25 pointer-events-none" />}
    </div>
  );
}

export function PhotosGallery({
  photos = [],
  totalPhotoCount = null,
  loading = false,
  loadingMore = false,
  hasMore = false,
  onLoadMore,
  searchQuery = "",
  canWrite = false,
  canUpdate = false,
  uploading = false,
  onUploadClick,
  onOpenPhoto,
  onBatchFavorite,
  onBatchMove,
  onBatchDelete,
  onContextMenu,
  onTouchStart,
  onTouchMove,
  onTouchEnd,
}) {
  const [selectedPaths, setSelectedPaths] = useState(() => new Set());
  const gridRef = useRef(null);
  const [containerWidth, setContainerWidth] = useState(0);

  useEffect(() => {
    setSelectedPaths(new Set());
  }, [searchQuery]);

  useLayoutEffect(() => {
    const el = gridRef.current;
    if (!el) return undefined;
    const measure = () => setContainerWidth(el.clientWidth);
    measure();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
    // Re-run when the grid mounts (after loading / first photos arrive) so
    // the ref exists before measuring.
  }, [loading, photos.length]);

  const visible = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return q ? photos.filter((p) => (p.name || "").toLowerCase().includes(q)) : photos;
  }, [photos, searchQuery]);

  // Group consecutive photos by day (timeline order from the API).
  const groups = useMemo(() => {
    const out = [];
    for (const photo of visible) {
      const ts = photo.taken_at || photo.modified || 0;
      const key = dayKey(ts);
      const last = out[out.length - 1];
      if (last && last.key === key) last.items.push(photo);
      else out.push({ key, ts, items: [photo] });
    }
    return out;
  }, [visible]);

  const selectedItems = useMemo(
    () => photos.filter((p) => selectedPaths.has(p.path)),
    [photos, selectedPaths]
  );

  const toggleSelect = (photo) => {
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(photo.path)) next.delete(photo.path);
      else next.add(photo.path);
      return next;
    });
  };

  const selectable = canUpdate && (onBatchFavorite || onBatchMove || onBatchDelete);
  const showCheckbox = selectable || selectedPaths.size > 0;

  return (
    <div>
      {/* Batch action bar */}
      {canUpdate && selectedItems.length > 0 && (
        <div className="mb-3 px-3.5 py-2.5 rounded-xl bg-[#E8F0FE] border border-[#1A73E8]/25 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[13.5px] font-semibold text-[#1A73E8]">{selectedItems.length} selected</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {onBatchFavorite && (
              <button
                type="button"
                onClick={() => onBatchFavorite(selectedItems)}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-gray-50 text-[12.5px] font-medium text-gray-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Star className="w-3.5 h-3.5 text-amber-500" /> Star
              </button>
            )}
            {onBatchMove && (
              <button
                type="button"
                onClick={() => onBatchMove(selectedItems)}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-gray-50 text-[12.5px] font-medium text-gray-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FolderInput className="w-3.5 h-3.5 text-[#1A73E8]" /> Move
              </button>
            )}
            {onBatchDelete && (
              <button
                type="button"
                onClick={() => onBatchDelete(selectedItems)}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-red-50 text-[12.5px] font-medium text-red-600 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelectedPaths(new Set())}
              className="p-1.5 rounded-lg text-gray-600 hover:bg-white/80 cursor-pointer"
              aria-label="Clear selection"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-[14px] text-gray-500">Loading photos...</div>
      ) : visible.length === 0 ? (
        <div className="py-16 text-center px-4">
          <div className="w-12 h-12 rounded-2xl bg-[#E8F0FE] text-[#1A73E8] flex items-center justify-center mx-auto mb-3">
            <ImageIcon className="w-6 h-6" />
          </div>
          <div className="text-[15px] font-semibold text-gray-900">
            {searchQuery ? `No photos matching "${searchQuery}"` : "No photos"}
          </div>
          <p className="text-[13.5px] text-gray-500 mt-1">
            {searchQuery ? "Try a different search." : "No photos have been uploaded."}
          </p>
          {canWrite && onUploadClick && !searchQuery && (
            <button
              type="button"
              onClick={onUploadClick}
              disabled={uploading}
              className="mt-4 inline-flex items-center gap-2 px-4 h-9 rounded-xl bg-[#1A73E8] hover:bg-[#1557B0] disabled:opacity-60 text-white text-[13.5px] font-medium cursor-pointer"
            >
              <Upload className="w-4 h-4" /> {uploading ? "Uploading..." : "Upload Photos"}
            </button>
          )}
        </div>
      ) : (
        <>
          {typeof totalPhotoCount === "number" && (
            <p className="mb-2.5 text-[12.5px] text-gray-500">
              {visible.length} of {totalPhotoCount} photos
            </p>
          )}

          {/* No card wrapper and no extra padding: the grid uses only the
              shell page padding (measured div is the content width). */}
          <div ref={gridRef}>
            {groups.map((group) => (
              <section key={group.key} className="mb-5 last:mb-0">
                <h3 className="pb-1.5 text-[13px] font-semibold text-gray-800">
                  {dayLabel(group.ts)}
                </h3>
                {containerWidth > 0 &&
                  buildRows(group.items, containerWidth, targetRowHeight(containerWidth)).map(
                    (row, rowIdx) => (
                      <div
                        key={rowIdx}
                        className="flex"
                        style={{ gap: ROW_GAP, marginBottom: ROW_GAP }}
                      >
                        {row.items.map(({ photo, width }) => (
                          <PhotoTile
                            key={photo.path}
                            photo={photo}
                            width={width}
                            height={row.height}
                            selected={selectedPaths.has(photo.path)}
                            showCheckbox={showCheckbox}
                            anySelected={selectedPaths.size > 0}
                            onOpen={(item) => onOpenPhoto?.(item, visible)}
                            onToggleSelect={toggleSelect}
                            onContextMenu={onContextMenu}
                            onTouchStart={onTouchStart}
                            onTouchMove={onTouchMove}
                            onTouchEnd={onTouchEnd}
                          />
                        ))}
                      </div>
                    )
                  )}
              </section>
            ))}
          </div>

          {hasMore && (
            <div className="mt-6 text-center">
              <button
                type="button"
                onClick={onLoadMore}
                disabled={loadingMore}
                className="inline-flex items-center gap-2 px-5 h-10 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-60 text-[13.5px] font-medium text-gray-800 cursor-pointer"
              >
                {loadingMore && <LoaderCircle className="w-4 h-4 animate-spin" />}
                {loadingMore ? "Loading..." : "Load more photos"}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
