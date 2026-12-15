# PocketNode — Your Personal Cloud. Anywhere.

> **Superseded:** this document describes an older Node.js prototype (`client/` + `server/`, port 8000) that has been removed. For the current app (`frontend/` + Python `server/server.py` on port 8080), follow **[SETUP.md](SETUP.md)**.

Self-hosted personal cloud + media streaming. React/Vite/Tailwind frontend builds to
static assets in `client/dist/`; a single Node/Express server on **0.0.0.0:8000** serves
the UI **and** the API (auth, files, 206 streaming, admin). No external database — users,
stars, shares and trash live in `server/data/pocketnode-db.json`.

## Layout

```
server/   package.json  server.js   .env.example
client/   package.json  vite.config.js  index.html  tailwind.config.js
          src/App.jsx  main.jsx  index.css
          src/lib/api.js  format.js
          src/components/ Sidebar.jsx MobileNav.jsx TopBar.jsx FileExplorer.jsx
                          MusicPlayer.jsx VideoGallery.jsx AdminPanel.jsx Login.jsx
```

## Run locally (desktop dev)

```bash
# terminal 1 — backend (seeds owner admin / admin123 on first run)
cd server && npm install && npm start        # http://localhost:8000

# terminal 2 — frontend dev server (proxies /api -> :8000)
cd client && npm install && npm run dev      # http://localhost:5173
```

Production mode (single port, as on the phone):

```bash
cd client && npm install && npm run build    # -> client/dist
cd ../server && npm install && npm start     # http://0.0.0.0:8000 serves dist/ + API
```

Env vars: `PORT`, `HOST`, `JWT_SECRET` (**set a long random value in production**),
`TOKEN_TTL=7d`, `STORAGE_ROOT` (defaults to `./server/storage`, or `/storage/emulated/0`
if present), `OWNER_USERNAME`, `OWNER_PASSWORD`, `OWNER_NAME`, `CORS_ORIGIN`.

First run seeds the owner (`admin` / `admin123` unless overridden). **Change it**: sign in,
then Admin → Users (suspend/replace) — or set `OWNER_PASSWORD` before first boot.

## Termux setup (Android)

```bash
pkg update -y && pkg install -y nodejs git ffmpeg   # ffmpeg = video thumbnails (optional but recommended)
termux-setup-storage                                   # grants /storage/emulated/0 access, approve the dialog
git clone <your-repo-url> pocketnode && cd pocketnode

cd client && npm install && npm run build
cd ../server && npm install

export PORT=8000 HOST=0.0.0.0
export STORAGE_ROOT=/storage/emulated/0
export JWT_SECRET="$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")"
export OWNER_USERNAME=admin OWNER_PASSWORD='choose-a-strong-password'
npm start
# -> PocketNode listening on http://0.0.0.0:8000  (storage root: /storage/emulated/0)
```

Open `http://<phone-LAN-IP>:8000` in a browser on the same Wi-Fi (the LAN IP is printed at boot).

Notes for Termux:
- Keep Termux (and PocketNode) running in the foreground; use a wake-lock (`termux-wake-lock`)
  and disable battery optimisation for Termux so Android doesn't kill it.
- The Owner account browses `STORAGE_ROOT` directly (your shared storage). Regular users get
  an isolated home under `.pocketnode-users/<username>/` inside the storage root, with their own quota.
- Non-owner uploads are quota-checked after streaming; files are written with `multer` disk
  storage (no whole-file buffering in RAM).

## Remote access with Tailscale (recommended, no ports opened)

```bash
# On the phone (Android app or Termux):
#   Install the Tailscale app, sign in, enable it. Note the phone's tailnet name/IP, e.g. 100.x.y.z
# Or in Termux:
pkg install -y tailscale && tailscale up        # follow the auth URL
```

Then from any device on your tailnet, open:

```
http://<phone-tailscale-ip-or-hostname>:8000
```

PocketNode is bound to `0.0.0.0`, so it's reachable over LAN and over Tailscale without
change. **Do not port-forward 8000 to the public internet** — Tailscale's WireGuard tunnel
plus JWT login keeps it private. Optionally enable Tailscale HTTPS / a MagicDNS name and
bookmark it like `https://pocketnode.<tailnet>.ts.net`.

## Features

- **Invite-only auth** — JWT (`Authorization: Bearer`, or `?token=` for `<video>/<audio>`),
  bcrypt password hashes, Owner/User roles, active/suspended toggle, per-user quotas.
- **Files** — Home/My Storage browsing with breadcrumbs, list/grid, drag-and-drop upload
  with progress, rename, star, share toggle, trash (restore / delete forever), download,
  image & PDF inline preview, global search, Recent/Starred/Shared/Trash views.
- **Music** — All Songs / Playlists / Artists / Albums (derived from folders), desktop
  sticky mini-player (scrubber + volume), mobile full-screen Now Playing
  (shuffle / prev / play / next / repeat-all / repeat-one). Audio streams with byte-ranges.
- **Video** — responsive 3-col (desktop) / 2-col (mobile) grid, 16:9 thumbnails
  (ffmpeg frame grab, cached; graceful icon fallback), HD modal player over **HTTP 206**.
- **Admin (Owner only)** — Users (colored initial avatars, role, storage used, • Active),
  + Add User with quota, Storage per-user meters, Server metrics (LAN IP, storage mount,
  disk total/free, host/Node/uptime/memory), Settings.

## Security model

- Every file path is `path.resolve`d and checked against the user's root
  (`resolveSafe`) — `../` escapes are rejected; non-owners can only reach their own home
  plus items explicitly shared by id.
- Uploads sanitize filenames and de-duplicate (`name (1).ext`); rename rejects path separators.
- Trash is non-destructive by default (moves into `server/data/trash/<user>/`).

## API quick reference

| Method | Route | Notes |
|---|---|---|
| POST | `/api/auth/login` | `{username,password}` → `{token,user}` |
| GET | `/api/auth/me` | current user + usedBytes |
| GET | `/api/files?view=files\|recent\|starred\|shared\|trash\|music\|video&path=` | listing / media / special views |
| GET | `/api/files/search?q=` | name search |
| POST | `/api/files/upload?path=` | multipart `files[]`, streamed to disk |
| POST | `/api/files/folder` | `{path,name}` |
| PATCH | `/api/files/rename` \| `/star` \| `/share` | `{path, ...}` |
| DELETE | `/api/files` | `{path}` → trash |
| POST/DELETE | `/api/files/trash/restore` \| `/api/files/trash` | `{trashId}` |
| GET | `/api/files/download?path=&inline=1` | attachment or inline |
| GET | `/api/files/thumbnail?path=` | image or ffmpeg video frame |
| GET | `/api/stream/video\|audio?path=` | **206 Partial Content** (`Range:`) |
| GET/POST/PATCH/DELETE | `/api/admin/users[/:id]` | Owner only |
| GET | `/api/admin/server` | Owner only, host metrics |
| GET | `/api/health` | liveness |
