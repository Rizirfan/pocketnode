# PocketNode — Personal Cloud Drive, Music Player & Admin Console

PocketNode is a lightweight, self-hosted **Cloud Drive**, **Music Player**, and **Admin Console** built as an installable Progressive Web App (React + Vite + Tailwind CSS) powered by a zero-framework Python HTTP server (`server/server.py`). Designed to run seamlessly on **Android (Termux)**, **Windows**, **macOS**, or **Linux** over local Wi-Fi LAN or behind a tunnel:

- **Offline / Wi-Fi LAN Mode (Zero Internet):** Open `http://<host-ip>:8080` directly from phones, tablets, or desktops on the same network, or install PocketNode as a standalone PWA.
- **Public Tunnel Mode (Free):** Deploy `frontend/dist` via [Render](render.yaml), pair with GitHub Gist discovery (`backend/discovery.py`), and expose your local node with Cloudflare Quick Tunnel (`*.trycloudflare.com`) or `localhost.run` via [supervisor.py](server/supervisor.py).

---

## Core Surfaces & Themes

PocketNode uses a subtle frosted-glass UI with dedicated visual palettes and clear separation of concerns:

| Surface | Routes | Theme Palette | Access & Capabilities |
|---|---|---|---|
| **Auth Portal** | `/`, `/login`, `/admin-login` | Blue (`#0066FF`) · Black (`#0B0F19`) · White | Sign in, optional sign up (`ALLOW_REGISTRATION`), live server status badge, custom backend URL config, and PWA **Install App** prompt |
| **Cloud Drive** | `/vault`, `/drive` | Blue (`#0066FF`) · Black (`#0B0F19`) · White | Full Read, Write, and Update access for users by default (non-audio files & folders): multi-file upload, new folder, list/grid views, search, dark-backdrop image preview, video/audio preview, rename, **Move to Folder**, star, delete, desktop `...`/context menus, and mobile long-press action sheet |
| **Music Player** | `/music` | Purple (`#7C3AED`) · Black (`#0B0F19`) · White | Read & download-only shared music library for standard users, plus **personal playlists** users can create and manage (`created_by`). Extracts **embedded JPG/PNG artwork** directly from `.mp3` (ID3 APIC), `.m4a` (`covr`), and `.flac` tags, with Home, Songs, Albums, Artists, Playlists, Favourites, Recently Played, Queue Drawer, Mobile Bottom Nav + Floating Mini-Player, and Fullscreen Player |
| **Admin Console** | `/admin` | Blue (`#0066FF`) · Black (`#0B0F19`) · White | Admin-only dashboard: KPI cards, storage donut & breakdown, Media Indexer scan & thumbnail cache clear, **User Access Policy** toggles (`Read`, `Write`, `Update` for Cloud Drive; Music locked Read-Only for users), user account & role management, filesystem browser (`Media Root` & `Mobile Root`), `public/config.js` + Gist URL publisher, and Offline Admin Guide (`/admin-guide.html`) |

---

## Installable PWA & Brand Icons

PocketNode builds with full PWA support out of [frontend/public](frontend/public):

- **Icons (`frontend/public/icons/`)**: `icon.svg`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, and `apple-touch-icon.png` used for browser favicons, home-screen icons, and in-app navigation logos ([BrandLogo.jsx](frontend/src/components/BrandLogo.jsx)).
- **Web App Manifest ([manifest.webmanifest](frontend/public/manifest.webmanifest))**: Standalone display mode with app shortcuts to **Cloud Drive** (`/vault`), **Music Player** (`/music`), and **Admin Panel** (`/admin`).
- **Service Worker ([sw.js](frontend/public/sw.js))**: Caches the SPA shell and static assets for offline launch while bypassing `/api/*`, `/media/*`, `/thumb/*`, `/stream/*`, `/pb/*`, and `/config.js`.
- **In-App Install Prompt ([pwa.jsx](frontend/src/lib/pwa.jsx))**: Captures `beforeinstallprompt` for one-tap native install over `https://` or `localhost`, and opens a tailored Android/iOS Add-to-Home-Screen guide when accessed over plain `http://` LAN.

---

## Project Layout

```text
.
├── frontend/                  # React + Vite + Tailwind SPA (served from frontend/dist)
│   ├── index.html
│   ├── vite.config.js         # Vite dev server + proxy (/api, /media, /thumb, /stream, /health)
│   ├── public/                # manifest.webmanifest, sw.js, icons/, admin-guide.html
│   ├── dist/                  # Pre-built production bundle served by server/server.py
│   └── src/
│       ├── App.jsx            # React Router SPA routes & auth guards
│       ├── main.jsx           # App bootstrap + Service Worker registration
│       ├── components/        # AppShell, BrandLogo, TopBarControls, FileIcons, MobileTabBar
│       ├── features/          # AuthPage, CloudDrivePage, AdminPanelPage
│       └── lib/               # auth.jsx, format.js, pwa.jsx, theme.jsx, toast.jsx
├── backend/                   # Python libraries used by the server
│   ├── discovery.py           # GitHub Gist URL discovery updater
│   ├── media_index.py         # SQLite media indexer + thumbnails
│   ├── media_db.py            # Assets, favorites & playback progress
│   ├── user_db.py             # User accounts, roles (admin/user), and item ownership records
│   ├── vector_db.py           # Vector search storage (local SQLite or PocketBase)
│   └── pb_client.py           # Optional local PocketBase integration
├── server/                    # Server entry points & process management
│   ├── server.py              # HTTP API, auth, media streaming (206 Range + FFmpeg), SPA hosting
│   ├── supervisor.py          # Process & tunnel manager (cloudflared / localhost.run) + auto-update
│   └── start.sh               # Termux startup wrapper -> supervisor.py
├── documents/
│   ├── SETUP.md               # Step-by-step setup (local, Render + tunnel, Termux)
│   ├── ADMIN_GUIDE.md
│   └── POCKETNODE.md
├── others/
│   ├── cloud_policy.json      # Saved Cloud Drive access policy (runtime)
│   └── migrate_vectors_to_pb.py
├── public/
│   └── config.js              # Runtime backend URL & Gist discovery config (never commit live URLs)
├── .env.example               # Local environment variable template
└── render.yaml                # Render Static Site deploy config (builds frontend/dist)
```

---

## Media Category Folders

Inside the media root (`MEDIA_DIR`, default `./media/`) PocketNode auto-creates category folders on startup and sorts files into them **by format**:

| Folder | Formats |
|---|---|
| `photos/` | `.jpg .jpeg .png .gif .webp .bmp .svg .avif .heic .heif .tif .tiff .ico .jfif` + RAW (`.cr2 .nef .arw .dng .rw2 .orf`) |
| `videos/` | `.mp4 .mkv .webm .mov .m4v .avi .wmv .flv .3gp .mpg .mpeg .m2ts .ts .vob` |
| `documents/` | `.pdf .doc/.docx .xls/.xlsx .ppt/.pptx .csv/.tsv .txt .md .rtf .odt/.ods/.odp .epub .mobi` |
| `zip/` | `.zip .rar .7z .tar/.tar.gz .gz .bz2 .xz .tgz .zst .lz4 .cab .arj` etc. |
| `music/` | `.mp3 .m4a .wav .ogg .flac .aac .opus` |
| `others/` | everything else (including files without an extension) |

- **Uploads:** a file uploaded at the media root — or inside any category folder — lands in its correct category folder by format (e.g. a PDF uploaded in `photos/` goes to `documents/`). Uploads into your own custom folders/subfolders (albums, playlists, …) stay where you put them.
- **Existing files:** on startup, loose root files and files sitting directly in a category folder but belonging to another category are moved to the right folder (name collisions get a `(2)`, `(3)`… suffix; favourites, albums, ownership, and index records are updated). Files inside custom subfolders are never moved.
- **Opt out:** set `MEDIA_AUTO_ORGANIZE=0` in `.env` to keep the legacy flat behaviour.

```
media/
├── photos/      videos/    documents/
├── zip/         music/     others/
└── <your own folders stay as-is>
```

---

## Local Setup & Development

> For the complete step-by-step setup (local server, public Render frontend +
> tunnel discovery, Termux, and troubleshooting), see **[documents/SETUP.md](documents/SETUP.md)**. The short version:

### Prerequisites
- **Python 3.11+**
- **Node.js 18+ / npm** (only needed to develop or rebuild `frontend/`; `server/server.py` serves pre-built `frontend/dist/` with Python alone)
- *Optional*: **Pillow** (`pip install pillow`) for JPEG thumbnails/resizing of embedded cover art & images, and **FFmpeg** for video thumbnails and live `/stream/` transcoding.

### 1. Configure Environment
```bash
cp .env.example .env
```
Edit `.env` with your local password (`MEDIA_PASS`), storage path (`MEDIA_DIR`), and options (`ALLOW_REGISTRATION=0` for private use). If `.env` is omitted, `server/server.py` generates initial credentials and `SESSION_SECRET` on first launch.

### 2. Run in Production / LAN Mode (Single Server)
```bash
# Build frontend bundle (when modifying files in frontend/)
npm --prefix frontend install
npm --prefix frontend run build

# Start backend + built SPA on http://127.0.0.1:8080
python server/server.py
```
Access from any device on the same Wi-Fi network at `http://<your-computer-or-phone-ip>:8080`.

### 3. Run in Development Mode (Vite HMR + API Proxy)
Terminal 1 (backend on `:8080`):
```bash
python server/server.py
```
Terminal 2 (Vite dev server with LAN access on `:5173`):
```bash
npm --prefix frontend run dev -- --host
```
Vite automatically proxies `/api`, `/media`, `/thumb`, `/stream`, and `/health` to `http://127.0.0.1:8080` via [vite.config.js](frontend/vite.config.js).

---

## Termux Deployment (Android Self-Hosting)

1. Install packages in Termux:
   ```bash
   pkg update && pkg upgrade -y
   pkg install -y python git tmux cloudflared
   termux-setup-storage
   ```
   *(Optional: `pkg install -y ffmpeg` or `pkg install -y python-pillow` for video & image thumbnails.)*
2. Clone and configure:
   ```bash
   git clone https://github.com/Rizirfan/pocketnode.git ~/pocketnode
   cd ~/pocketnode
   chmod +x server/start.sh
   cp .env.example .env
   nano .env
   ```
3. Launch inside `tmux`:
   ```bash
   tmux new -s pocketnode
   ./server/start.sh
   ```
   Detach anytime with `Ctrl+B`, then `D`. See [ADMIN_GUIDE.md](documents/ADMIN_GUIDE.md) or `/admin-guide.html` for full Termux, Wi-Fi hotspot, and troubleshooting steps.

---

## Permissions Model (Drive vs. Music)

- **Cloud Drive (`/vault`, `/drive`)**:
  - Standard users have **Read**, **Write** (upload / create folders), and **Update** (rename / move / star / delete) permissions on Drive files and folders by default (`DEFAULT_CLOUD_POLICY = {"read": True, "write": True, "update": True}`).
  - Admins can toggle Drive `Read`, `Write`, or `Update` policy for standard users at any time from **Admin Panel → User Access Policy** (`POST /api/admin/policy`, saved in `others/cloud_policy.json`).
- **Music Library (`/music` & audio files)**:
  - Audio tracks (`.mp3`, `.m4a`, `.flac`, `.wav`, `.ogg`, `.opus`) and folders containing audio files are **Read & Download only** for standard users (cannot upload, rename, move, or delete music library files).
  - Standard users **can** create, play, add tracks to, remove tracks from, and delete **their own playlists** (`created_by`).

---

## API Overview

| Group | Endpoints |
|---|---|
| **Auth** | `GET /api/status`, `GET /api/health`, `GET /api/auth/me`, `POST /api/auth/login`, `POST /api/auth/register`, `POST /api/auth/logout`, `POST /api/auth/theme` (save account theme `system`/`light`/`dark` in DB) |
| **Drive & Media** | `GET /api/media`, `POST /api/media/upload`, `POST /api/media/mkdir`, `POST /api/media/rename`, `POST /api/media/move`, `POST /api/media/delete`, `GET /api/media/detail`, `GET /api/media/continue`, `POST /api/media/progress`, `GET /api/media/subtitles` |
| **Streaming & Art** | `GET /media/<path>` (HTTP `206` seeking & `?download=1`), `GET /thumb/<path>?w=480&v=<mtime>`, `GET /stream/<path>` |
| **Playlists & Stars** | `GET /api/photos/timeline`, `GET /api/photos/stats`, `GET /api/photos/memories`, `POST /api/photos/favorite`, `GET/POST /api/photos/albums`, `GET /api/photos/albums/<id>`, `POST /api/photos/albums/<id>/(update\|delete\|items)` |
| **Admin** | `GET /api/admin/overview`, `POST /api/admin/policy`, `POST /api/admin/users/role`, `POST /api/admin/users/delete`, `GET /api/admin/library`, `POST /api/admin/library/scan`, `POST /api/admin/library/thumbs`, `GET/POST /api/admin/fs/(list\|read\|raw\|write\|mkdir\|rename\|move\|delete\|upload)`, `POST /api/admin/publish`, `GET /api/admin/discovery` |

---

## Security Practices

- Never commit `.env`, `users.db`, `media_index.db`, `vectors.db`, `cloud_policy.json`, `.thumbs/`, `node_modules/`, or personal media directories (`media/`) — all are listed in [`.gitignore`](.gitignore).
- Set `ALLOW_REGISTRATION=0` in `.env` unless public account registration is intended.
- Keep `public/config.js` empty in Git; inject `BACKEND_URL` or `DISCOVERY_GIST_ID` via Render environment variables or [supervisor.py](server/supervisor.py) at runtime.
