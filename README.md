# SMARTCUT – Furniture Design & Cutting Optimizer

React + Vite + Tailwind + Zustand + Dexie (IndexedDB). Runs fully in the browser with no backend.

## Setup

```bash
cd smartcut
npm install
npm run dev
```

Open the URL shown in the terminal (usually `http://localhost:5173`).

## Build

```bash
npm run build
npm run preview
```

Output is in `dist/`.

## PWA (offline & install)

1. Run a **production** build (`npm run build`) and serve `dist/` over **HTTPS** (or `localhost`). Service workers require a secure context in production.
2. `vite-plugin-pwa` registers a service worker that caches built assets. After the first successful load, revisits work offline for cached URLs.
3. Projects are stored in **IndexedDB** (`smartcut-db`) via Dexie, not in the service worker cache—data stays on the device.
4. **Install**: use the browser “Install app” / “Add to Home Screen” action when prompted (Chrome, Edge, Safari on iOS, etc.).
5. **Icons**: `npm install` runs `scripts/write-pwa-icons.mjs` and writes placeholder PNGs under `public/icons/`. Replace `icon-192.png` and `icon-512.png` with branded artwork if you like.

## Architecture notes (future)

- `src/lib/future/` holds stubs for cloud sync, accounts, and native wrappers (Android WebView / Flutter) without changing the core optimizer.

## Standard sheet

Default board size is **2440 × 1220 mm** (see `src/engine/types.ts`). The packer uses a guillotine-style placement with largest-area-first ordering and optional 90° rotation per piece.
