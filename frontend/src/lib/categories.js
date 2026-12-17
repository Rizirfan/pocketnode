import {
  Archive,
  FileText,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Music,
} from "lucide-react";

/**
 * Media category folders auto-created by the server inside the media root
 * (photos / videos / documents / zip / music / others — see MEDIA_CATEGORY_DIRS
 * in server/server.py). Keep this list + the extension sets in sync with it.
 */
export const MEDIA_CATEGORIES = [
  {
    id: "photos",
    label: "Photos",
    icon: ImageIcon,
    formats: "JPG, PNG, WebP, HEIC, GIF, SVG…",
    folderMain: "#374151",
    folderLight: "#6B7280",
    tile: "bg-gray-100/90 text-gray-800 border-gray-200/80",
    chip: "bg-white/85 text-gray-800 hover:bg-gray-100 border-gray-200/80",
    chipActive: "bg-[#111827] text-white border-[#111827]",
  },
  {
    id: "videos",
    label: "Videos",
    icon: Film,
    formats: "MP4, MKV, WebM, MOV, AVI…",
    folderMain: "#374151",
    folderLight: "#6B7280",
    tile: "bg-gray-100/90 text-gray-800 border-gray-200/80",
    chip: "bg-white/85 text-gray-800 hover:bg-gray-100 border-gray-200/80",
    chipActive: "bg-[#111827] text-white border-[#111827]",
  },
  {
    id: "documents",
    label: "Documents",
    icon: FileText,
    formats: "PDF, DOCX, XLSX, PPTX, TXT, EPUB…",
    folderMain: "#374151",
    folderLight: "#6B7280",
    tile: "bg-gray-100/90 text-gray-800 border-gray-200/80",
    chip: "bg-white/85 text-gray-800 hover:bg-gray-100 border-gray-200/80",
    chipActive: "bg-[#111827] text-white border-[#111827]",
  },
  {
    id: "zip",
    label: "ZIP",
    icon: Archive,
    formats: "ZIP, RAR, 7Z, TAR.GZ, XZ…",
    folderMain: "#374151",
    folderLight: "#6B7280",
    tile: "bg-gray-100/90 text-gray-800 border-gray-200/80",
    chip: "bg-white/85 text-gray-800 hover:bg-gray-100 border-gray-200/80",
    chipActive: "bg-[#111827] text-white border-[#111827]",
  },
  {
    id: "music",
    label: "Music",
    icon: Music,
    formats: "MP3, M4A, FLAC, WAV, OGG, OPUS…",
    folderMain: "#374151",
    folderLight: "#6B7280",
    tile: "bg-gray-100/90 text-gray-800 border-gray-200/80",
    chip: "bg-white/85 text-gray-800 hover:bg-gray-100 border-gray-200/80",
    chipActive: "bg-[#111827] text-white border-[#111827]",
  },
  {
    id: "others",
    label: "Others",
    icon: FolderOpen,
    formats: "Everything else",
    folderMain: "#374151",
    folderLight: "#6B7280",
    tile: "bg-gray-100/90 text-gray-800 border-gray-200/80",
    chip: "bg-white/85 text-gray-800 hover:bg-gray-100 border-gray-200/80",
    chipActive: "bg-[#111827] text-white border-[#111827]",
  },
];

export const CATEGORY_BY_ID = Object.fromEntries(MEDIA_CATEGORIES.map((c) => [c.id, c]));

/** Category for a server directory path — only root-level category folders count. */
export function categoryForDir(dir = "") {
  const clean = String(dir || "").split("/").filter(Boolean);
  if (clean.length !== 1) return null;
  return CATEGORY_BY_ID[clean[0].toLowerCase()] || null;
}

/** Category for a folder item (path is preferred, falls back to its name). */
export function categoryForFolderItem(item) {
  if (!item) return null;
  return categoryForDir(item.path || item.name || "");
}

export function isCategoryFolder(item) {
  return Boolean(categoryForFolderItem(item));
}

// Extension sets mirroring media_category_for_name() in server/server.py.
const PHOTO_EXTS = new Set([
  ".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp", ".svg", ".avif",
  ".heic", ".heif", ".tif", ".tiff", ".ico", ".jfif",
  ".cr2", ".nef", ".arw", ".dng", ".rw2", ".orf",
]);
const VIDEO_EXTS = new Set([
  ".mp4", ".mkv", ".webm", ".mov", ".m4v", ".avi",
  ".wmv", ".flv", ".3gp", ".mpg", ".mpeg", ".m2ts", ".ts", ".vob",
]);
const MUSIC_EXTS = new Set([".mp3", ".m4a", ".wav", ".ogg", ".flac", ".aac", ".opus"]);
const DOCUMENT_EXTS = new Set([
  ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx",
  ".csv", ".tsv", ".txt", ".md", ".markdown", ".rtf",
  ".odt", ".ods", ".odp", ".epub", ".mobi",
]);
const ARCHIVE_EXTS = new Set([
  ".zip", ".rar", ".7z", ".tar", ".gz", ".bz2", ".xz", ".tgz", ".tbz2",
  ".txz", ".zst", ".lz4", ".cab", ".arj", ".lha", ".lzh", ".ace",
]);

/** Predict the category folder the server will sort a file name into. */
export function categoryForFileName(name = "") {
  const clean = String(name || "").toLowerCase();
  if (clean.endsWith(".tar.gz") || clean.endsWith(".tar.bz2") || clean.endsWith(".tar.xz") || clean.endsWith(".tar.zst")) {
    return "zip";
  }
  const dot = clean.lastIndexOf(".");
  const ext = dot >= 0 ? clean.slice(dot) : "";
  if (ARCHIVE_EXTS.has(ext)) return "zip";
  if (PHOTO_EXTS.has(ext)) return "photos";
  if (VIDEO_EXTS.has(ext)) return "videos";
  if (MUSIC_EXTS.has(ext)) return "music";
  if (DOCUMENT_EXTS.has(ext)) return "documents";
  return "others";
}
