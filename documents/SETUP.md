# PocketNode — Step-by-Step Setup

Complete setup for the current layout:

```text
frontend/    React + Vite app (frontend/dist is the built bundle)
backend/     Python libraries (database, indexer, PocketBase, discovery)
server/      server.py (entry point), supervisor.py (tunnel + restarts), start.sh
documents/   Guides (this file, ADMIN_GUIDE.md)
others/      cloud_policy.json (runtime), migrate_vectors_to_pb.py
public/      config.js (runtime backend URL config, served to the frontend)
```

## How it works

```text
Browser ──► Render (public static frontend only, no data)
                │
                │  reads tunnel URL from public Gist discovery
                ▼
        HTTPS tunnel (cloudflared / localhost.run)
                │
                ▼
        Local server  127.0.0.1:8080  ──►  your files (MEDIA_DIR), users, databases
```

- The local server **binds loopback only** (`127.0.0.1:8080`) by default — security first.
- Public access always goes through an **HTTPS tunnel** to that loopback port.
- The frontend finds the current tunnel URL through a **public GitHub Gist**, so the
  Render page keeps working even when a quick-tunnel URL changes on restart.

You need: Python 3.11+, Node.js 18+ (only to rebuild the frontend), Git.
Optional: `cloudflared` (or SSH for localhost.run), FFmpeg/Pillow (thumbnails).

---

## Step 1 — Get the code

```bash
git clone https://github.com/Rizirfan/pocketnode.git
cd pocketnode
git pull          # if you already have the folder: get the latest main
```

## Step 2 — Build the frontend (only needed once, or after code changes)

A pre-built bundle is committed at `frontend/dist`, so you only rebuild after
editing anything under `frontend/src`:

```bash
npm --prefix frontend install
npm --prefix frontend run build
```

## Step 3 — Create the discovery Gist (for public/Render mode)

1. On GitHub, create a **public** Gist containing one file, `pocketnode.json`:

   ```json
   { "backend_url": "https://placeholder.example.com", "updated_at": 0 }
   ```

2. Copy the Gist ID from its URL (`gist.github.com/<user>/<ID>`).
3. Create a GitHub token with Gist write access (used only by the local server
   to publish the tunnel URL). Keep it secret — it goes in your local `.env` only.

## Step 4 — Configure your local server (`.env`)

```bash
cp .env.example .env
```

Edit `.env` and set at least:

| Key | Value | Notes |
|---|---|---|
| `HOST` | `127.0.0.1` | Loopback only — do not change unless you understand the risk (see Step 8) |
| `PORT` | `8080` | The one specific port the tunnel forwards to |
| `MEDIA_USER` / `MEDIA_PASS` | strong admin password | First admin login |
| `ALLOW_REGISTRATION` | `0` | Keep public sign-ups off |
| `MEDIA_DIR` | path to your files folder | Termux: run `termux-setup-storage` first |
| `FRONTEND_URL` | `https://<your-app>.onrender.com` | Exact deployed frontend origin (enables secure cross-origin sign-in) |
| `DISCOVERY_GIST_ID` | your public Gist ID | Lets the hosted frontend find this server |
| `GITHUB_GIST_TOKEN` | your Gist token | Server-side only, publishes the tunnel URL |
| `TUNNEL_MODE` | `auto` | `cloudflared` needs the binary installed; or `off` for LAN-only |

Never commit `.env`.

## Step 5 — Deploy the frontend to Render (public page)

1. In Render, create a **Static Site** from this repo (or use `render.yaml` as a Blueprint).
2. Build command (already in `render.yaml`):

   ```bash
   npm --prefix frontend ci && npm --prefix frontend run build
   ```

   Publish path: `./frontend/dist`
3. Set the Render environment variable **`DISCOVERY_GIST_ID`** to the same public
   Gist ID. (Optional: a fixed `BACKEND_URL` if you use a named tunnel instead.)
4. Deploy, then note your public URL, e.g. `https://pocketnode-frontend-xxxx.onrender.com`.
5. Put that exact URL in your local `.env` as `FRONTEND_URL` (Step 4), then restart
   the local server in Step 6.

## Step 6 — Start the local server (this is where your data lives)

Production / tunnel mode (recommended):

```bash
# Windows / macOS / Linux, from the repo root:
python server/server.py
```

With supervisor (auto-restart + tunnel + auto-update) — Termux or desktop:

```bash
./server/start.sh        # Termux: chmod +x server/start.sh first
```

Verify:

- Log shows `PocketNode (…) listening on http://127.0.0.1:8080`
- The tunnel URL is printed (and published to your Gist)
- `http://127.0.0.1:8080` opens the app on this machine

Leave this running on the device that holds `MEDIA_DIR`. **No server = no data**,
whatever page you open.

## Step 7 — Use the public page

1. Open your Render URL from any network.
2. The frontend reads the current tunnel URL from the Gist and connects to your
   local server. The server-status badge should show **Server Online**.
3. Sign in with the admin account from `.env`.
4. If it still points at an old tunnel: the discovered URL is cached for 6 hours —
   wait, or clear it (browser dev tools → Application → Local Storage → remove
   `pn_discovered_backend`), or set the backend manually via the **Server** dialog
   on the login page.

## Step 8 — Private/LAN mode (optional)

Same machine only: `http://127.0.0.1:8080` — works with the defaults, no tunnel.

Trusted home LAN direct access (less secure, no HTTPS): set `HOST=0.0.0.0` in
`.env`, restart, then use `http://<lan-ip>:8080` from other devices on that LAN.
Do not port-forward plain HTTP from the internet; use the tunnel (Step 6–7) for
any public access.

## Step 9 — Development mode (frontend hot-reload)

Terminal 1 — backend:

```bash
python server/server.py
```

Terminal 2 — Vite (proxies API/media to `127.0.0.1:8080`):

```bash
npm --prefix frontend run dev -- --host
```

Open `http://localhost:5173`.

## Step 10 — Termux (Android) deployment

```bash
pkg update && pkg upgrade -y
pkg install -y python git tmux cloudflared
termux-setup-storage        # approve the storage permission dialog
git clone https://github.com/Rizirfan/pocketnode.git ~/pocketnode
cd ~/pocketnode
chmod +x server/start.sh
cp .env.example .env        # then edit: MEDIA_PASS, MEDIA_DIR, FRONTEND_URL, DISCOVERY_GIST_ID, GITHUB_GIST_TOKEN
tmux new -s pocketnode
./server/start.sh
```

Detach with `Ctrl+B` then `D`; reattach with `tmux attach -t pocketnode`.
See [ADMIN_GUIDE.md](ADMIN_GUIDE.md) for offline/Termux operation and troubleshooting.

---

## Security checklist

- [ ] Strong `MEDIA_PASS`; `ALLOW_REGISTRATION=0`
- [ ] `HOST=127.0.0.1` (loopback) — public reachability only through the HTTPS tunnel
- [ ] `FRONTEND_URL` is the exact deployed origin; never `CORS_ORIGINS=*` in public
- [ ] Gist is public for reads, but `GITHUB_GIST_TOKEN` exists only in local `.env` (never committed, never in Render env)
- [ ] `.env` is gitignored — keep it that way
- [ ] Update safely: `git pull`, then `npm --prefix frontend run build`, restart the server

## Troubleshooting

| Symptom | Check |
|---|---|
| Public page loads but “Server Offline” | Local server + tunnel not running (Step 6); then Gist updated (supervisor log); then Render env `DISCOVERY_GIST_ID` set **and redeployed** (Step 5) |
| Sign-in loops / fails only on the public page | `FRONTEND_URL` in `.env` must exactly match the Render origin (`https://…`, no trailing path); restart the server after changing it |
| Browser blocks requests from public page | Mixed content: backend must be reached over the **HTTPS tunnel**, never plain `http://<lan-ip>:8080` |
| Works on LAN, not public | Expected with loopback bind — use the tunnel flow (Steps 6–7), not port-forwarded HTTP |
| Stale tunnel after restart | Discovery cache lasts 6 hours: clear `pn_discovered_backend` in Local Storage, or set the backend manually on the login page (**Server**) |
| Port already in use | Stop the old instance: `pkill -f 'server.py|supervisor.py'`, then start again |
| Frontend changes not showing | Rebuild (`npm --prefix frontend run build`) and redeploy Render; hard-refresh the browser (service worker) |
