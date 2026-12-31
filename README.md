# Pradyumn.dev — Portfolio

AI Engineer & Full-Stack Mobile Developer portfolio featuring **Bloomi** (main project, live on Google Play Store), **Lume**, **Resume IQ**, **CopyClip**, **Agentic AI System**, **AiToXr Mobile App**, and **EV Station Map**.

## Repository Structure

```text
.
├── Cargo.toml                 # Zero-dependency multi-threaded Rust static server
├── .cargo/config.toml         # Self-contained GNU target + bundled rust-lld config
├── src/                       # Modular Rust HTTP/1.1 server (RAM cache, gzip, Range, ETag)
│   ├── main.rs
│   ├── config.rs
│   ├── cache.rs
│   └── http.rs
├── scripts/
│   ├── compress-assets.py     # Generates .cache/gz/ (gzip-9) from public/
│   └── start.bat              # One-click Windows launcher for Rust server
├── public/                    # Interactive WebGL/GSAP static portfolio served by Rust
│   ├── index.html
│   ├── css/
│   ├── js/site-data.js        # Single source of truth for static site content
│   ├── projects/              # Bloomi (9-screen gallery) + all 6 case studies
│   └── assets/                # Only active Pradyumn & project assets (unused assets removed)
└── web/                       # Modular Vite + React 18 + CSS Modules portfolio app
    ├── index.html
    ├── vite.config.js         # @/ aliases, CSS Modules, vendor chunking
    ├── package.json
    ├── public/assets/         # Minimal active media only
    └── src/
        ├── main.jsx
        ├── App.jsx            # React Router + lazy/Suspense code-splitting
        ├── styles/            # tokens.css & globals.css
        ├── data/              # profile.js, projects.js, services.js, skills.js
        ├── hooks/             # useDocumentTitle, useInView, usePointerTilt
        ├── components/        # layout/ (Navbar, Footer) & ui/ (Button, SectionHeader)
        ├── sections/          # Hero, ProjectReel, About (3D voxel), WhyMe, Services, Toolkit
        └── pages/             # HomePage, ProjectsPage, ProjectDetailPage, NotFoundPage
```

## Quick Start

### 1. Vite + React + CSS Modules (`web/`)
```powershell
cd web
npm install
npm run dev       # http://localhost:5173
npm run build     # production build in web/dist/
```

### 2. High-Performance Rust Server (`public/`)
```powershell
.\scripts\start.bat   # http://localhost:8000 (RAM cache + gzip-9 + Keep-Alive + Range)
```

## Featured Project Order
1. **★ Bloomi** — Live on [Google Play Store](https://play.google.com/store/apps/details?id=com.bloomi.app.bloomi)
2. **Lume** — Node.js video streaming backend
3. **Resume IQ** — AI resume analyzer & ATS scorer
4. **CopyClip** — 7-feature offline-first Play Store app
5. **Agentic AI System** — Multi-LLM stateful LangGraph + MCP platform
6. **AiToXr — Production Mobile App** — Real-time Flutter + WebSocket + AI
7. **EV Station Map** — Real-time Android geolocation locator
