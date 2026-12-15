import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { resolveDiscoveryBackend } from "@/lib/auth";
import "./index.css";

if (typeof window !== "undefined" && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
  });
}

const root = ReactDOM.createRoot(document.getElementById("root"));
// Resolve the tunnel backend from discovery Gist first (public-hosted
// frontend case), then render so the first API calls hit the right server.
resolveDiscoveryBackend()
  .catch(() => {})
  .finally(() => {
    root.render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );
  });
