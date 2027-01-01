# Pradyumn.dev

AI Engineer & Full-Stack Mobile Developer portfolio powered by **Next.js (TypeScript / App Router) + Bun + CSS Modules**, preserving the exact UI, images, audio, and 3D WebGL experiences inside `public/` — plus the optional zero-dependency **Rust** static server in `rust-server/`.

## Project Structure

```text
.
├── package.json               # Next.js 15 + React 19 + TypeScript (Bun scripts)
├── next.config.ts             # Clean rewrites to preserve exact UI, 3D & audio
├── tsconfig.json
├── vercel.json                # Vercel deployment using Bun + Next.js
├── src/
│   ├── app/
│   │   ├── layout.tsx         # Root metadata, OG preview & 3D voxel favicon
│   │   ├── globals.css
│   │   ├── page.tsx
│   │   ├── page.module.css    # Scoped CSS Module
│   │   └── not-found.tsx
│   ├── components/
│   │   ├── ResponsiveShell.tsx
│   │   └── ResponsiveShell.module.css
│   └── lib/
│       └── site.ts            # Typed site metadata constants
├── rust-server/               # Optional zero-dependency Rust RAM-cached HTTP server
│   ├── Cargo.toml
│   ├── .cargo/config.toml
│   └── src/{main,config,cache,http}.rs
├── scripts/
│   ├── compress-assets.py
│   └── start.bat
└── public/                    # Exact UI, images, sounds, 3D voxel bust, Bloomi & case studies
```

## Quick Start (Bun + Next.js)

```powershell
bun install
bun run dev      # http://localhost:3000
bun run build    # production build
bun run start    # production server
```

## Optional Rust Server

```powershell
bun run rust:build
bun run rust:start   # http://localhost:8000
```
