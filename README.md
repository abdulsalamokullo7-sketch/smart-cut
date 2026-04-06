# SMARTCUT – Furniture Design & Cutting Optimizer

React + Vite + TypeScript + Tailwind + Zustand. Data is stored in the browser with Dexie (IndexedDB). No backend.

## Commands

```bash
npm install
npm run dev      # development server
npm run build    # production build → dist/
npm run preview  # preview production build locally
```

## Deploy

Build the `dist/` folder and host it on any static host. For client-side routing (`/project/:id`, etc.), configure the host to serve `index.html` for paths that are not static files.
