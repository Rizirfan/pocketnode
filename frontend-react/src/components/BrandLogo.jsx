import React from "react";

export function CloudLogo({ className = "w-9 h-9" }) {
  return (
    <svg
      viewBox="0 0 48 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} shrink-0`}
      aria-label="PocketNode"
    >
      <path
        d="M38.5 15.2C37.6 8.9 32.2 4 25.6 4C20.4 4 15.9 7 13.8 11.4C13.1 11.2 12.3 11.1 11.5 11.1C6.8 11.1 3 14.9 3 19.6C3 20.1 3.1 20.6 3.2 21.1C1.3 22.5 0 24.8 0 27.4C0 31.6 3.4 35 7.6 35H37.8C43.4 35 48 30.5 48 24.9C48 19.8 43.9 15.6 38.5 15.2Z"
        fill="#1A73E8"
      />
      <path
        d="M24 14L18.5 19.5H22V27H26V19.5H29.5L24 14Z"
        fill="white"
        fillOpacity="0.95"
      />
    </svg>
  );
}
