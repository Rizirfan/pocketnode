import React, { useEffect, useState } from "react";
import { Archive, FileCode2, FileText, Film, Music } from "lucide-react";
import { mediaUrl, thumbUrl } from "@/lib/auth";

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
    return (
      <div className={`${dim} flex items-center justify-center shrink-0`}>
        <svg viewBox="0 0 36 30" fill="none" className="w-full h-full">
          <path
            d="M2 5C2 3.34315 3.34315 2 5 2H12.5858C13.1162 2 13.6249 2.21071 14 2.58579L16.4142 5C16.7893 5.37507 17.298 5.58579 17.8284 5.58579H31C32.6569 5.58579 34 6.92893 34 8.58579V25C34 26.6569 32.6569 28 31 28H5C3.34315 28 2 26.6569 2 25V5Z"
            fill="#1A73E8"
          />
          <path
            d="M2 8.5H34V25C34 26.6569 32.6569 28 31 28H5C3.34315 28 2 26.6569 2 25V8.5Z"
            fill="#3B82F6"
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
      <div className={`${dim} rounded-md bg-sky-50 text-[#1A73E8] border border-sky-100 flex items-center justify-center shrink-0 text-[9px] font-bold`}>
        IMG
      </div>
    );
  }

  if (file?.kind === "video") {
    return (
      <div className={`${dim} rounded-md bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center shrink-0`}>
        <Film className={size === "lg" ? "w-5 h-5" : "w-4 h-4"} />
      </div>
    );
  }

  if (file?.kind === "audio") {
    return (
      <div className={`${dim} rounded-md bg-cyan-50 text-cyan-700 border border-cyan-100 flex items-center justify-center shrink-0`}>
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
            fill="#DC2626"
          />
          <path d="M19 2V9H26L19 2Z" fill="#FCA5A5" />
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
            fill="#16A34A"
          />
          <path d="M19 2V9H26L19 2Z" fill="#86EFAC" />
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

  if (name.endsWith(".zip") || name.endsWith(".rar") || name.endsWith(".7z") || name.endsWith(".tar") || name.endsWith(".gz")) {
    return (
      <div className={`${dim} rounded-md bg-amber-50 text-amber-700 border border-amber-200/80 flex items-center justify-center shrink-0`}>
        <Archive className={size === "lg" ? "w-5 h-5" : "w-4 h-4"} />
      </div>
    );
  }

  if (name.endsWith(".js") || name.endsWith(".jsx") || name.endsWith(".ts") || name.endsWith(".tsx") || name.endsWith(".py") || name.endsWith(".json") || name.endsWith(".html") || name.endsWith(".css")) {
    return (
      <div className={`${dim} rounded-md bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center shrink-0`}>
        <FileCode2 className={size === "lg" ? "w-5 h-5" : "w-4 h-4"} />
      </div>
    );
  }

  return (
    <div className={`${dim} rounded-md bg-[#E8F0FE] text-[#1A73E8] flex items-center justify-center shrink-0`}>
      <FileText className={size === "lg" ? "w-5 h-5" : "w-4 h-4"} />
    </div>
  );
}
