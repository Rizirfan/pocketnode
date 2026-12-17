import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  FolderInput,
  FolderOpen,
  MoreVertical,
  Play,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { mediaUrl, thumbUrl } from "@/lib/auth";
import { formatBytes, formatDuration, formatRelativeTime } from "@/lib/format";
import { useTransfers } from "@/lib/transfers";

/**
 * Full-screen media lab for photos & videos. `photos` is the ordered media
 * list the user opened from (Photos tab / file list); navigation wraps
 * around the ends and supports arrow keys + touch swipe. Videos play
 * inline with a thumbnail poster.
 */
export function PhotoLightbox({
  photos = [],
  activeIndex = 0,
  onChangeIndex,
  onClose,
  favoritePaths,
  canUpdate = false,
  isAdmin = false,
  onToggleFavorite,
  onRename,
  onMove,
  onDelete,
  onOpenFolder,
}) {
  const [failed, setFailed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { downloadFile } = useTransfers();

  const index = photos.length
    ? Math.min(Math.max(0, activeIndex), photos.length - 1)
    : 0;
  const photo = photos[index];

  useEffect(() => {
    setFailed(false);
    setMenuOpen(false);
  }, [photo?.path, photo?.modified]);

  const step = useCallback(
    (dir) => {
      if (!photos.length) return;
      onChangeIndex?.((index + dir + photos.length) % photos.length);
    },
    [photos.length, index, onChangeIndex]
  );

  // Touch swipe on the stage: swipe left -> next, swipe right -> previous.
  const touchStartXRef = useRef(null);
  const onTouchStart = (e) => {
    touchStartXRef.current = e.touches?.[0]?.clientX ?? null;
  };
  const onTouchEnd = (e) => {
    const startX = touchStartXRef.current;
    touchStartXRef.current = null;
    if (startX == null) return;
    const endX = e.changedTouches?.[0]?.clientX;
    if (typeof endX !== "number") return;
    const dx = endX - startX;
    if (Math.abs(dx) < 48) return;
    step(dx < 0 ? 1 : -1);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [step, onClose]);

  if (!photo) return null;

  const parentDir = photo.path.includes("/") ? photo.path.split("/").slice(0, -1).join("/") : "";
  const isStarred = favoritePaths?.has(photo.path) || photo.favorite;
  const canModify = canUpdate && (isAdmin || photo.can_delete);
  const takenLabel = photo.taken_at
    ? new Date(photo.taken_at * 1000).toLocaleString()
    : formatRelativeTime(photo.modified);

  const navBtn =
    "absolute top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center cursor-pointer disabled:opacity-30";

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/95 flex flex-col"
      role="dialog"
      aria-label={`${photo.kind === "video" ? "Video" : "Photo"} viewer: ${photo.name}`}
      onClick={onClose}
    >
      {/* Top bar */}
      <div
        className="flex items-center justify-between gap-3 px-4 py-3 text-white shrink-0"
        style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top, 0px))" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          <div className="text-[14.5px] font-semibold truncate max-w-[60vw]">{photo.name}</div>
          <div className="text-[12px] text-white/60 truncate">
            {index + 1} of {photos.length}
            {photo.kind === "video" ? ", Video" : ""}
            {photo.camera ? `, ${photo.camera}` : ""}
            {photo.kind === "video" && photo.duration ? `, ${formatDuration(photo.duration)}` : ""}
            {`, ${takenLabel}`}
            {photo.size ? `, ${formatBytes(photo.size)}` : ""}
            {photo.width && photo.height ? `, ${photo.width}x${photo.height}` : ""}
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0 relative">
          {canUpdate && onToggleFavorite && (
            <button
              type="button"
              onClick={() => onToggleFavorite(photo)}
              className="p-2 rounded-full hover:bg-white/15 cursor-pointer"
              aria-label={isStarred ? "Unstar file" : "Star file"}
              title={isStarred ? "Remove from Starred" : "Add to Starred"}
            >
              <Star className={`w-5 h-5 ${isStarred ? "text-amber-400 fill-amber-400 pn-star-pop" : "text-white"}`} />
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              downloadFile(mediaUrl(photo.path, { download: true }), photo.name, photo.size || 0);
            }}
            className="p-2 rounded-full hover:bg-white/15 cursor-pointer"
            title="Download"
            aria-label="Download file"
          >
            <Download className="w-5 h-5 text-white" />
          </button>
          {canModify && (
            <>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="p-2 rounded-full hover:bg-white/15 cursor-pointer text-white"
                aria-label="More actions"
              >
                <MoreVertical className="w-5 h-5" />
              </button>
              {menuOpen && (
                <div className="pn-menu-in absolute right-12 top-11 w-48 bg-white rounded-xl shadow-xl border border-gray-200 py-1.5 z-10 text-gray-800">
                  {onRename && (
                    <button
                      type="button"
                      onClick={() => { setMenuOpen(false); onRename(photo); }}
                      className="w-full text-left px-3.5 py-2 text-[13px] hover:bg-gray-50 flex items-center gap-2.5 cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4 text-gray-500" /> Rename
                    </button>
                  )}
                  {onMove && (
                    <button
                      type="button"
                      onClick={() => { setMenuOpen(false); onMove(photo); }}
                      className="w-full text-left px-3.5 py-2 text-[13px] hover:bg-gray-50 flex items-center gap-2.5 cursor-pointer"
                    >
                      <FolderInput className="w-4 h-4 text-gray-700" /> Move to...
                    </button>
                  )}
                  {onOpenFolder && (
                    <button
                      type="button"
                      onClick={() => { setMenuOpen(false); onOpenFolder(parentDir); }}
                      className="w-full text-left px-3.5 py-2 text-[13px] hover:bg-gray-50 flex items-center gap-2.5 cursor-pointer"
                    >
                      <FolderOpen className="w-4 h-4 text-gray-500" /> Open Folder
                    </button>
                  )}
                  {onDelete && (
                    <button
                      type="button"
                      onClick={() => { setMenuOpen(false); onDelete(photo); }}
                      className="w-full text-left px-3.5 py-2 text-[13px] text-red-600 hover:bg-red-50 flex items-center gap-2.5 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" /> Delete
                    </button>
                  )}
                </div>
              )}
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/15 cursor-pointer"
            aria-label="Back to gallery"
            title="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/15 cursor-pointer"
            aria-label="Close viewer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Stage */}
      <div
        className="relative flex-1 min-h-0 flex items-center justify-center px-3 sm:px-14 pb-4"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        {photo.kind === "video" ? (
          <video
            key={photo.path}
            src={mediaUrl(photo.path)}
            poster={thumbUrl(photo.path, 1280, photo.modified)}
            controls
            autoPlay
            playsInline
            preload="metadata"
            className="max-h-full max-w-full rounded-lg bg-black"
          />
        ) : failed ? (
          <img
            src={mediaUrl(photo.path)}
            alt={photo.name}
            className="max-h-full max-w-full object-contain rounded-lg"
          />
        ) : (
          <img
            src={thumbUrl(photo.path, 1920, photo.modified)}
            alt={photo.name}
            onError={() => setFailed(true)}
            className="max-h-full max-w-full object-contain rounded-lg shadow-2xl"
          />
        )}

        {photos.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => step(-1)}
              className={`${navBtn} left-3`}
              aria-label="Previous media"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              className={`${navBtn} right-3`}
              aria-label="Next media"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </>
        )}
      </div>

      {/* Thumbnail strip */}
      {photos.length > 1 && (
        <div
          className="shrink-0 flex gap-2 overflow-x-auto px-4 pb-4 justify-start sm:justify-center"
          style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom, 0px))" }}
          onClick={(e) => e.stopPropagation()}
        >
          {photos.map((p, i) => (
            <button
              key={p.path}
              type="button"
              onClick={() => onChangeIndex?.(i)}
              className={`relative w-14 h-14 rounded-lg overflow-hidden shrink-0 cursor-pointer ring-2 transition ${
                i === index ? "ring-white opacity-100" : "ring-transparent opacity-60 hover:opacity-100"
              }`}
              aria-label={`Show ${p.name}`}
            >
              <img
                src={thumbUrl(p.path, 160, p.modified)}
                alt=""
                loading="lazy"
                className="w-full h-full object-cover bg-white/10"
              />
              {p.kind === "video" && (
                <span className="absolute inset-0 grid place-items-center pointer-events-none">
                  <Play className="w-5 h-5 text-white drop-shadow" fill="currentColor" />
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
