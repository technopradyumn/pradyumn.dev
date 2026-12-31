# kevjsx-portfolio

High-performance Rust static server serving a complete local copy of [kevjsx.in](https://kevjsx.in/) — all 20 pages, click-open project detail pages, interactive 3D scenes, paintings, and audio assets — from RAM with pre-compressed gzip.

## Project Structure

```text
.
├── .cargo/
│   └── config.toml            # Self-contained GNU target + bundled rust-lld config
├── .cache/
│   └── gz/                    # Pre-compressed gzip-9 asset cache (gitignored)
├── scripts/
│   ├── compress-assets.py     # Generates .cache/gz/ from public/
│   └── start.bat              # One-click build & launch script (Windows)
├── src/
│   ├── main.rs                # CLI bootstrap, listener, and worker thread pool
│   ├── config.rs              # MIME types, Cache-Control, compression rules
│   ├── cache.rs               # Recursive loader, Arc<[u8]> RAM cache, clean-URL aliases
│   └── http.rs                # HTTP/1.1 Keep-Alive, ETag/304, Range/206, gzip
├── public/
│   ├── index.html             # Main landing page
│   ├── 404.html               # Custom 404 page
│   ├── favicon.ico
│   ├── robots.txt
│   ├── sitemap.xml
│   ├── css/                   # All 17 stylesheets
│   ├── js/                    # All 23 application scripts
│   ├── projects/              # /projects index + all 18 /projects/<slug> pages
│   └── assets/                # Images, 3D models/textures, paintings, audio, vendor JS
├── Cargo.toml
├── .gitignore
└── README.md
```

## Quick Start

```powershell
# 1. Pre-compress assets for gzip delivery
python scripts/compress-assets.py

# 2. Build the Rust release server (zero external crates)
cargo +stable-x86_64-pc-windows-gnu build --release

# 3. Run the server
.\target\x86_64-pc-windows-gnu\release\kevjsx-portfolio.exe public 8000
```

Or simply run:

```powershell
.\scripts\start.bat
```

Open **http://localhost:8000**.

## Server Features

- **RAM-cached assets (`Arc<[u8]>`)** — zero per-request disk I/O.
- **Pre-compressed gzip-9** — automatically served when `Accept-Encoding: gzip` is present (`Vary: Accept-Encoding`).
- **HTTP/1.1 Keep-Alive & `TCP_NODELAY`** — low-latency parallel asset delivery over a multi-threaded worker pool.
- **Direct clean-URL routing** — `/projects` and `/projects/<slug>` return HTTP `200` directly without redirects.
- **Conditional caching & media streaming** — `Cache-Control: immutable` for `/assets/`, `ETag` / `304 Not Modified`, HTTP `Range` (`206 Partial Content`) for `.mp3` audio, and custom `404.html`.
