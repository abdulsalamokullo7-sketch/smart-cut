import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";

export function AppShell({ children }: { children: ReactNode }) {
  const loc = useLocation();
  const isHome = loc.pathname === "/";

  return (
    <div className="min-h-screen bg-workshop-50 text-slate-900 flex flex-col">
      <header className="border-b border-workshop-200 bg-white/90 backdrop-blur sticky top-0 z-20 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center gap-3 justify-between">
          <Link to="/" className="flex items-center gap-2 group">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-workshop-700 text-white font-bold text-sm shadow">
              SC
            </span>
            <div>
              <div className="font-bold text-workshop-900 leading-tight group-hover:text-workshop-700">
                SMARTCUT
              </div>
              <div className="text-xs text-slate-500">
                Furniture design & cutting optimizer
              </div>
            </div>
          </Link>
          {isHome ? (
            <span className="text-sm text-slate-500">Projects</span>
          ) : (
            <Link
              to="/"
              className="text-sm font-medium text-workshop-700 hover:underline"
            >
              ← Dashboard
            </Link>
          )}
        </div>
      </header>
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6">{children}</main>
      <footer className="border-t border-workshop-200 bg-white py-4 text-center text-xs text-slate-500">
        SMARTCUT runs locally on your device — no server.
      </footer>
    </div>
  );
}
