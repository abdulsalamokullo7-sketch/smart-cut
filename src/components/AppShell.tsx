import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";

export function AppShell({ children }: { children: ReactNode }) {
  const loc = useLocation();
  const isHome = loc.pathname === "/";
  const [online, setOnline] = useState(
    () => typeof navigator !== "undefined" && navigator.onLine
  );

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
      <header className="border-b border-slate-200 bg-white sticky top-0 z-20 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center gap-4 justify-between">
          <Link
            to="/"
            className="flex flex-col gap-0.5 group text-left min-w-0"
          >
            <span className="text-2xl sm:text-[1.65rem] font-bold tracking-tight text-slate-900 leading-none">
              Smart<span className="text-workshop-600">Cut</span>
            </span>
            <span className="text-xs sm:text-sm text-slate-500 font-medium">
              Sheet cutting optimizer
            </span>
          </Link>
          <div className="flex flex-wrap items-center gap-3 justify-end">
            {!online && (
              <span
                className="text-xs sm:text-sm font-semibold text-amber-900 bg-amber-100 border border-amber-200/80 px-2.5 py-1.5 rounded-lg"
                title="App and your projects work without internet. Sync is not used."
              >
                Offline — all features on this device
              </span>
            )}
            {isHome ? (
              <span className="text-sm text-slate-500 font-medium">Projects</span>
            ) : (
              <Link
                to="/"
                className="text-base font-semibold text-workshop-700 hover:text-workshop-800 min-h-[44px] inline-flex items-center px-2"
              >
                ← Dashboard
              </Link>
            )}
          </div>
        </div>
      </header>
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
        {children}
      </main>
      <footer className="border-t border-slate-200 bg-white py-5 text-center text-sm text-slate-500 px-4">
        <p>SmartCut runs on your device — no cloud required.</p>
        <p className="mt-1 text-xs text-slate-400 max-w-xl mx-auto">
          After the first visit (while online), the app is cached and every page
          works offline, including your saved projects.
        </p>
      </footer>
    </div>
  );
}
