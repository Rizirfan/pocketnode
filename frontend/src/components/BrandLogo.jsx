import React, { useId } from "react";

export function CloudLogo({ className = "w-8 h-8" }) {
  const maskId = useId();
  return (
    <svg
      viewBox="0 0 512 512"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} shrink-0`}
      aria-label="PocketNode"
    >
      <defs>
        <mask id={maskId}>
          <rect width="512" height="512" fill="white" />
          <g transform="translate(88 128) scale(7)">
            <path d="M24 14L18.5 19.5H22V27H26V19.5H29.5L24 14Z" fill="black" />
          </g>
        </mask>
      </defs>
      <rect width="512" height="512" rx="112" ry="112" fill="#232328" />
      <g transform="translate(88 128) scale(7)">
        <path
          d="M38.5 15.2C37.6 8.9 32.2 4 25.6 4C20.4 4 15.9 7 13.8 11.4C13.1 11.2 12.3 11.1 11.5 11.1C6.8 11.1 3 14.9 3 19.6C3 20.1 3.1 20.6 3.2 21.1C1.3 22.5 0 24.8 0 27.4C0 31.6 3.4 35 7.6 35H37.8C43.4 35 48 30.5 48 24.9C48 19.8 43.9 15.6 38.5 15.2Z"
          fill="#F5F5F7"
          mask={`url(#${maskId})`}
        />
      </g>
    </svg>
  );
}
