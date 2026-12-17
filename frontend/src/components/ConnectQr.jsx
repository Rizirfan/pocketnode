import React from "react";
import QRCode from "react-qr-code";

/**
 * Scannable QR code for a PocketNode connect URL (e.g. an Admin-scanned
 * LAN IP such as http://192.168.1.20:8080). Scanning it with a phone
 * camera opens the URL directly.
 *
 * The backing is forced white via inline styles (not the `bg-white`
 * utility) so the `.dark` surface remapping in index.css can never turn
 * the QR background dark and break scanning in dark mode.
 */
export function ConnectQr({ url, size = 56, padding = 6, className = "", fluid = false }) {
  if (!url) return null;
  return (
    <span
      className={`inline-flex ${fluid ? "w-full" : "shrink-0"} items-center justify-center ${className}`}
      style={{
        backgroundColor: "#FFFFFF",
        padding,
        borderRadius: 10,
        border: "1px solid #E5E7EB",
        lineHeight: 0,
      }}
    >
      <QRCode
        value={url}
        size={size}
        bgColor="#FFFFFF"
        fgColor="#000000"
        level="M"
        title={url}
        style={
          fluid
            ? { height: "auto", width: "100%", maxWidth: size, display: "block" }
            : { height: "auto", maxWidth: "100%" }
        }
      />
    </span>
  );
}
