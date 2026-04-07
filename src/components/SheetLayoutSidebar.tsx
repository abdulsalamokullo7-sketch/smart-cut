import type { OptimizationResult } from "@/engine/types";

export function SheetLayoutSidebar({ result }: { result: OptimizationResult }) {
  const sw = result.sheetWidthMm;
  const sh = result.sheetHeightMm;

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-600">
          Sheet list & offcuts
        </h3>
        <p className="text-sm text-slate-600 mt-1.5 leading-snug">
          Stock {sw}×{sh} mm · Kerf {result.kerfMm} mm
        </p>
      </div>
      <div className="space-y-3">
        {result.byMaterial.flatMap((m) =>
          m.sheets.map((sheet) => (
            <article
              key={`${m.material}-${sheet.sheetIndex}`}
              className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 text-base shadow-sm"
            >
              <div className="font-semibold text-slate-900 text-base sm:text-lg border-b border-slate-100 pb-2 mb-3 leading-snug">
                {m.material.charAt(0).toUpperCase() + m.material.slice(1)} · Sheet{" "}
                {sheet.sheetIndex} of {m.totalSheets}
              </div>
              <div className="text-xs font-bold uppercase tracking-wide text-slate-600 mb-2">
                Parts on this sheet
              </div>
              {sheet.placed.length === 0 ? (
                <p className="text-slate-500 text-sm">No parts</p>
              ) : (
                <ul className="space-y-3 text-slate-800">
                  {sheet.placed.map((p, i) => (
                    <li
                      key={`${p.partId}-${p.instanceIndex}-${i}`}
                      className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-3 text-sm sm:text-base leading-snug"
                    >
                      <span className="min-w-0 font-medium break-words">{p.name}</span>
                      <span className="shrink-0 tabular-nums text-slate-600 text-sm sm:text-base">
                        {Math.round(p.width)}×{Math.round(p.height)}
                        {p.rotated ? " ↻" : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {sheet.freeRects.length > 0 && (
                <div className="mt-4 pt-3 border-t border-slate-100">
                  <div className="text-xs font-bold uppercase tracking-wide text-slate-600 mb-2">
                    Offcuts (remaining stock)
                  </div>
                  <ul className="space-y-2 text-slate-600 text-sm leading-snug">
                    {sheet.freeRects.map((fr, i) => (
                      <li
                        key={i}
                        className="flex justify-between gap-2 tabular-nums"
                      >
                        <span>#{i + 1}</span>
                        <span>
                          {Math.round(fr.width)}×{Math.round(fr.height)} mm ·{" "}
                          {(fr.area / 1_000_000).toFixed(3)} m²
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </article>
          ))
        )}
      </div>
    </div>
  );
}
