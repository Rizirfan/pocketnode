import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, "..", "dist");
const outFile = path.join(distDir, "config.js");

const backendUrl = (process.env.BACKEND_URL || "").trim().replace(/\/+$/, "");
const gistId = (process.env.DISCOVERY_GIST_ID || "").trim();

if (backendUrl || gistId) {
  fs.mkdirSync(distDir, { recursive: true });
  fs.writeFileSync(
    outFile,
    `window.POCKETNODE_CONFIG = ${JSON.stringify({
      BACKEND_URL: backendUrl,
      DISCOVERY_GIST_ID: gistId,
    })};\n`,
    "utf8",
  );
}
