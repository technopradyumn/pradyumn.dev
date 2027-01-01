# Pradyumn.dev — Rust Portfolio

Single, zero-dependency, multi-threaded **Rust** portfolio server serving **Pradyumn.dev** straight from RAM with pre-compressed gzip-9, HTTP/1.1 Keep-Alive, `TCP_NODELAY`, `ETag`/`304`, and `Range`/`206` audio streaming.

## Project Structure

```text
.
├── Cargo.toml                 # Zero-dependency Rust release build (opt-level 3, LTO, strip)
├── .cargo/config.toml         # Self-contained GNU target + bundled rust-lld config
├── .cache/gz/                 # Pre-compressed gzip-9 cache (gitignored)
├── src/                       # Modular Rust HTTP/1.1 server
│   ├── main.rs                # CLI bootstrap, listener & worker thread pool
│   ├── config.rs              # MIME types, Cache-Control & compression rules
│   ├── cache.rs               # Arc<[u8]> RAM cache & clean-URL aliases
│   └── http.rs                # HTTP/1.1 Keep-Alive, ETag/304, Range/206, gzip
├── scripts/
│   ├── compress-assets.py     # Generates .cache/gz/ from public/
│   └── start.bat              # One-click build & launch script (Windows)
└── public/                    # Portfolio site (only active assets)
    ├── index.html
    ├── 404.html
    ├── favicon.ico / robots.txt / sitemap.xml
    ├── css/                   # All 17 stylesheets
    ├── js/                    # All scripts + centralized site-data.js
    ├── projects/              # /projects + all 7 case studies (Bloomi #1 with 9-screen gallery)
    └── assets/                # 3D voxel portrait, Bloomi, Resume IQ, project WebPs, audio, vendor JS
```

## Quick Start

```powershell
# One-click start
.\scripts\start.bat
```

Or manually:

```powershell
python scripts/compress-assets.py
cargo +stable-x86_64-pc-windows-gnu build --release
.\target\x86_64-pc-windows-gnu\release\pradyumn-portfolio.exe public 8000
```

Open **http://localhost:8000**.

## Projects Order (Single Source: `public/js/site-data.js`)
1. **★ Bloomi** — Main Project · Live on [Google Play Store](https://play.google.com/store/apps/details?id=com.bloomi.app.bloomi)
2. **Lume** — Node.js video streaming backend
3. **Resume IQ** — AI resume analyzer & ATS scorer
4. **CopyClip** — 7-feature offline-first Play Store app
5. **Agentic AI System** — Multi-LLM stateful LangGraph + MCP platform
6. **AiToXr — Production Mobile App** — Real-time Flutter + WebSocket + AI
7. **EV Station Map** — Real-time Android geolocation locator

