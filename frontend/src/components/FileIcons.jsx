import React, { useEffect, useState } from "react";
import { Archive, FileCode2, FileText, Film, Music } from "lucide-react";
import { mediaUrl, thumbUrl } from "@/lib/auth";
import { categoryForFolderItem } from "@/lib/categories";

const ARCHIVE_SUFFIXES = [
  ".zip", ".rar", ".7z", ".tar", ".gz", ".bz2", ".xz", ".tgz", ".tbz2",
  ".txz", ".zst", ".lz4", ".cab", ".arj", ".lha", ".lzh", ".ace",
];

export function FileTypeIcon({ file, size = "md" }) {
  const [useFallback, setUseFallback] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  useEffect(() => {
    setUseFallback(false);
    setImgFailed(false);
  }, [file?.path, file?.modified]);

  const dim = size === "lg" ? "w-12 h-12" : size === "sm" ? "w-7 h-7" : "w-9 h-9 md:w-8 md:h-8";
  const name = (file?.name || "").toLowerCase();

  if (file?.isDir || file?.kind === "folder") {
    // Category folders use adaptive monochrome slate; custom folders stay default blue.
    const category = categoryForFolderItem(file);
    const main = category ? undefined : "#1A73E8";
    const light = category ? undefined : "#3B82F6";
    return (
      <div className={`${dim} flex items-center justify-center shrink-0`} title={category?.label}>
        <svg viewBox="0 0 36 30" fill="none" className="w-full h-full">
          <path
            d="M2 5C2 3.34315 3.34315 2 5 2H12.5858C13.1162 2 13.6249 2.21071 14 2.58579L16.4142 5C16.7893 5.37507 17.298 5.58579 17.8284 5.58579H31C32.6569 5.58579 34 6.92893 34 8.58579V25C34 26.6569 32.6569 28 31 28H5C3.34315 28 2 26.6569 2 25V5Z"
            fill={main}
            className={category ? "pn-cat-folder-back" : undefined}
          />
          <path
            d="M2 8.5H34V25C34 26.6569 32.6569 28 31 28H5C3.34315 28 2 26.6569 2 25V8.5Z"
            fill={light}
            className={category ? "pn-cat-folder-front" : undefined}
          />
        </svg>
      </div>
    );
  }

  if (file?.kind === "image") {
    if (!imgFailed && file.path) {
      return (
        <div className={`${dim} rounded-md overflow-hidden border border-gray-200 shrink-0 bg-gray-100`}>
          <img
            src={useFallback ? mediaUrl(file.path) : thumbUrl(file.path, 240, file.modified)}
            alt={file.name}
            loading="lazy"
            onError={() => {
              if (!useFallback) setUseFallback(true);
              else setImgFailed(true);
            }}
            className="w-full h-full object-cover"
          />
        </div>
      );
    }
    return (
      <div className={`${dim} pn-file-blue rounded-md border flex items-center justify-center shrink-0 text-[9px] font-bold`}>
        IMG
      </div>
    );
  }

  if (file?.kind === "video") {
    return (
      <div className={`${dim} pn-file-blue rounded-md border flex items-center justify-center shrink-0`}>
        <Film className={size === "lg" ? "w-5 h-5" : "w-4 h-4"} />
      </div>
    );
  }

  if (file?.kind === "audio") {
    return (
      <div className={`${dim} pn-file-blue rounded-md border flex items-center justify-center shrink-0`}>
        <Music className={size === "lg" ? "w-5 h-5" : "w-4 h-4"} />
      </div>
    );
  }

  if (name.endsWith(".pdf")) {
    return (
      <div className={`${dim} flex items-center justify-center shrink-0`}>
        <svg viewBox="0 0 28 32" fill="none" className="w-full h-full">
          <path
            d="M4 2C2.89543 2 2 2.89543 2 4V28C2 29.1046 2.89543 30 4 30H24C25.1046 30 26 29.1046 26 28V9L19 2H4Z"
            fill="#1A73E8"
          />
          <path d="M19 2V9H26L19 2Z" fill="#93C5FD" />
          <text
            x="14"
            y="22.5"
            textAnchor="middle"
            fill="white"
            fontSize="7.5"
            fontWeight="700"
          >
            PDF
          </text>
        </svg>
      </div>
    );
  }

  if (name.endsWith(".xlsx") || name.endsWith(".xls") || name.endsWith(".csv")) {
    return (
      <div className={`${dim} flex items-center justify-center shrink-0`}>
        <svg viewBox="0 0 28 32" fill="none" className="w-full h-full">
          <path
            d="M4 2C2.89543 2 2 2.89543 2 4V28C2 29.1046 2.89543 30 4 30H24C25.1046 30 26 29.1046 26 28V9L19 2H4Z"
            fill="#1A73E8"
          />
          <path d="M19 2V9H26L19 2Z" fill="#93C5FD" />
          <text
            x="14"
            y="22.5"
            textAnchor="middle"
            fill="white"
            fontSize="8.5"
            fontWeight="700"
          >
            XLS
          </text>
        </svg>
      </div>
    );
  }

  if (name.endsWith(".doc") || name.endsWith(".docx")) {
    return (
      <div className={`${dim} flex items-center justify-center shrink-0`}>
        <svg viewBox="0 0 28 32" fill="none" className="w-full h-full">
          <path
            d="M4 2C2.89543 2 2 2.89543 2 4V28C2 29.1046 2.89543 30 4 30H24C25.1046 30 26 29.1046 26 28V9L19 2H4Z"
            fill="#1A73E8"
          />
          <path d="M19 2V9H26L19 2Z" fill="#93C5FD" />
          <text
            x="14"
            y="22.5"
            textAnchor="middle"
            fill="white"
            fontSize="8.5"
            fontWeight="700"
          >
            DOC
          </text>
        </svg>
      </div>
    );
  }

  if (name.endsWith(".ppt") || name.endsWith(".pptx")) {
    return (
      <div className={`${dim} flex items-center justify-center shrink-0`}>
        <svg viewBox="0 0 28 32" fill="none" className="w-full h-full">
          <path
            d="M4 2C2.89543 2 2 2.89543 2 4V28C2 29.1046 2.89543 30 4 30H24C25.1046 30 26 29.1046 26 28V9L19 2H4Z"
            fill="#1A73E8"
          />
          <path d="M19 2V9H26L19 2Z" fill="#93C5FD" />
          <text
            x="14"
            y="22.5"
            textAnchor="middle"
            fill="white"
            fontSize="8.5"
            fontWeight="700"
          >
            PPT
          </text>
        </svg>
      </div>
    );
  }

  if (ARCHIVE_SUFFIXES.some((s) => name.endsWith(s))) {
    return (
      <div className={`${dim} pn-file-blue rounded-md border flex items-center justify-center shrink-0`}>
        <Archive className={size === "lg" ? "w-5 h-5" : "w-4 h-4"} />
      </div>
    );
  }

  if (name.endsWith(".js") || name.endsWith(".jsx") || name.endsWith(".ts") || name.endsWith(".tsx") || name.endsWith(".py") || name.endsWith(".json") || name.endsWith(".html") || name.endsWith(".css")) {
    return (
      <div className={`${dim} pn-file-blue rounded-md border flex items-center justify-center shrink-0`}>
        <FileCode2 className={size === "lg" ? "w-5 h-5" : "w-4 h-4"} />
      </div>
    );
  }

  return (
    <div className={`${dim} pn-file-blue rounded-md border flex items-center justify-center shrink-0`}>
      <FileText className={size === "lg" ? "w-5 h-5" : "w-4 h-4"} />
    </div>
  );
}
