import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CuttingLayoutCanvas } from "@/components/CuttingLayoutCanvas";
import { SheetLayoutSidebar } from "@/components/SheetLayoutSidebar";
import { optimizeCutting, type PartInput } from "@/engine/packing";
import type { OptimizationResult } from "@/engine/types";
import { normalizeSheetDimensions } from "@/engine/sheet";
import { downloadBomCsv } from "@/export/bomExport";
import { downloadLayoutPdf, downloadSummaryTxt } from "@/export/pdfExport";
import { summarizeParts, useProjectStore } from "@/store/useProjectStore";

const btnPrimary =
  "touch-manipulation min-h-[52px] sm:min-h-[56px] w-full sm:w-auto px-6 sm:px-10 rounded-xl bg-workshop-700 text-white text-base sm:text-lg font-semibold shadow-md hover:bg-workshop-800 active:scale-[0.99] disabled:opacity-50 disabled:pointer-events-none transition-all inline-flex items-center justify-center";
const btnSecondary =
  "touch-manipulation min-h-[52px] sm:min-h-[56px] w-full sm:w-auto px-6 sm:px-10 rounded-xl border-2 border-slate-300 bg-white text-slate-900 text-base sm:text-lg font-semibold hover:bg-slate-50 hover:border-slate-400 transition-colors inline-flex items-center justify-center";

type PackOutcome =
  | { ok: true; result: OptimizationResult }
  | { ok: false; message: string };

export function CuttingResults() {
  const { id } = useParams<{ id: string }>();
  const { hydrated, hydrate, getProject } = useProjectStore();
  const project = id ? getProject(id) : undefined;

  const inputs: PartInput[] = useMemo(() => {
    if (!project) return [];
    return project.parts.map((p) => ({
      id: p.id,
      name: p.name,
      widthMm: p.widthMm,
      heightMm: p.heightMm,
      quantity: p.quantity,
      material: p.material,
    }));
  }, [project]);

  const kerfMm = project?.kerfMm ?? 3;

  const sheetDims = useMemo(
    () =>
      normalizeSheetDimensions(project?.sheetWidthMm, project?.sheetHeightMm),
    [project?.sheetWidthMm, project?.sheetHeightMm]
  );

  const packOutcome = useMemo((): PackOutcome => {
    try {
      return {
        ok: true,
        result: optimizeCutting(inputs, kerfMm, sheetDims),
      };
    } catch (e) {
      const message =
        e instanceof Error ? e.message : "Layout calculation failed.";
      console.error("SmartCut optimizeCutting:", e);
      return { ok: false, message };
    }
  }, [inputs, kerfMm, sheetDims]);

  const hasLayoutSheets = useMemo(() => {
    if (!packOutcome.ok) return false;
    return packOutcome.result.byMaterial.some((m) => m.sheets.length > 0);
  }, [packOutcome]);

  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(() =>
    typeof window !== "undefined"
      ? Math.max(280, Math.min(window.innerWidth - 40, 1600))
      : 400
  );
  const [layoutZoom, setLayoutZoom] = useState(1);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    const measure = () => {
      const el = containerRef.current;
      const w = el
        ? Math.max(240, el.clientWidth - 4)
        : Math.max(280, Math.min(window.innerWidth - 40, 1600));
      setWidth(w);
    };
    measure();
    const raf = requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    const el = containerRef.current;
    const ro = new ResizeObserver(measure);
    if (el) ro.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
      ro.disconnect();
    };
  }, [project?.id, hasLayoutSheets]);

  const bomSummary = useMemo(
    () => (project ? summarizeParts(project.parts) : null),
    [project]
  );

  if (!hydrated) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-lg text-slate-600">
        Loading…
      </div>
    );
  }

  if (!id || !project) {
    return (
      <div className="rounded-2xl border border-workshop-200 bg-white p-8">
        <p className="text-slate-600 mb-4">Project not found.</p>
        <Link
          to="/"
          className="text-workshop-700 font-semibold text-lg hover:underline"
        >
          Back to dashboard
        </Link>
      </div>
    );
  }

  if (!packOutcome.ok) {
    return (
      <div className="space-y-8 pb-12">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">
              Cutting results
            </h1>
            <p className="text-xl text-slate-700 mt-2 font-medium">
              {project.name}
            </p>
          </div>
          <Link
            to={`/project/${id}`}
            className={`${btnSecondary} inline-flex items-center justify-center shrink-0`}
          >
            ← Edit project
          </Link>
        </div>
        <div
          className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-950"
          role="alert"
        >
          <h2 className="text-lg font-bold mb-2">Could not calculate layout</h2>
          <p className="text-sm leading-relaxed opacity-95">
            {packOutcome.message}
          </p>
          <p className="text-sm mt-3 text-red-900/80">
            Try changing sheet size or kerf in the editor, or remove problematic
            parts.
          </p>
        </div>
      </div>
    );
  }

  const result = packOutcome.result;
  const costPerSheet = project.costPerSheet ?? 0;
  const totalProjectCost =
    costPerSheet > 0 ? costPerSheet * result.totalSheets : null;

  const hasLayout = result.byMaterial.some((m) => m.sheets.length > 0);

  const costLabel =
    totalProjectCost != null ? totalProjectCost.toFixed(2) : "—";
  const costSub =
    totalProjectCost != null
      ? `${costPerSheet.toFixed(2)} × ${result.totalSheets} sheet(s)`
      : "Set “cost per sheet” in project editor";

  return (
    <div className="space-y-8 sm:space-y-10 pb-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:gap-6">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900 tracking-tight leading-tight">
            Cutting results
          </h1>
          <p className="text-lg sm:text-xl text-slate-700 mt-2 font-medium break-words">
            {project.name}
          </p>
          <p className="text-sm sm:text-base text-slate-500 mt-3 leading-relaxed">
            Sheet {result.sheetWidthMm} × {result.sheetHeightMm} mm · Kerf{" "}
            {result.kerfMm} mm
          </p>
        </div>
        <Link
          to={`/project/${id}`}
          className={`${btnSecondary} shrink-0 w-full sm:w-auto`}
        >
          ← Edit project
        </Link>
      </div>

      <section
        className="rounded-2xl border-2 border-workshop-500/30 bg-white p-5 sm:p-8 shadow-md ring-1 ring-workshop-600/10"
        aria-labelledby="results-heading"
      >
        <h2
          id="results-heading"
          className="text-xs sm:text-sm font-bold uppercase tracking-wider text-workshop-800 mb-5 sm:mb-6"
        >
          Project results
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 lg:gap-8">
          <PrimaryStat
            label="Sheets used"
            value={String(result.totalSheets)}
            sub={`${result.sheetWidthMm}×${result.sheetHeightMm} mm stock`}
          />
          <PrimaryStat label="Total cost" value={costLabel} sub={costSub} />
          <PrimaryStat
            label="Waste"
            value={`${result.totalWastePercent.toFixed(1)}%`}
            sub="Unused area ÷ total sheet area"
          />
          <PrimaryStat
            label="Efficiency"
            value={`${result.overallEfficiencyPercent.toFixed(1)}%`}
            sub="Part area on sheets"
          />
        </div>

        <div className="mt-8 pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-5 text-left">
          <div>
            <div className="text-xs font-semibold uppercase text-slate-500 tracking-wide">
              Pieces
            </div>
            <div className="text-xl sm:text-lg font-bold text-slate-900 mt-1 tabular-nums">
              {result.totalPieceCount}
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase text-slate-500 tracking-wide">
              Material area
            </div>
            <div className="text-xl sm:text-lg font-bold text-slate-900 mt-1 tabular-nums">
              {(result.totalMaterialAreaMm2 / 1_000_000).toFixed(2)} m²
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase text-slate-500 tracking-wide">
              Material groups
            </div>
            <div className="text-xl sm:text-lg font-bold text-slate-900 mt-1 tabular-nums">
              {result.byMaterial.length}
            </div>
          </div>
        </div>

        {result.oversizeParts.length > 0 && (
          <div
            className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
            role="status"
          >
            <div className="font-semibold mb-1">Oversize pieces (skipped)</div>
            <p className="text-xs mb-2 opacity-90">
              Usable area is inset by {result.kerfMm} mm from each sheet edge;
              each part needs nominal size + {result.kerfMm} mm in both
              dimensions to fit.
            </p>
            <ul className="list-disc pl-5 space-y-1">
              {result.oversizeParts.map((o, i) => (
                <li key={`${o.name}-${i}`}>
                  {o.name}: {Math.round(o.widthMm)}×{Math.round(o.heightMm)} mm
                  ({o.material}) — does not fit the usable sheet with kerf.
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {bomSummary && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
          <h2 className="text-xl font-bold text-slate-900 mb-3">
            Bill of materials
          </h2>
          <p className="text-slate-600 mb-4">
            Line items: <strong>{project.parts.length}</strong> · Total pieces:{" "}
            <strong>{bomSummary.totalPieces}</strong> · Total nominal area:{" "}
            <strong>
              {(bomSummary.totalAreaMm2 / 1_000_000).toFixed(3)} m²
            </strong>
          </p>
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900 mb-4">
          Per material
        </h2>
        <ul className="text-base text-slate-700 space-y-2">
          {result.byMaterial.length === 0 ? (
            <li>No parts to optimize. Add parts in the editor.</li>
          ) : (
            result.byMaterial.map((m) => (
              <li key={m.material}>
                <span className="font-semibold text-workshop-800">
                  {m.material}
                </span>
                : {m.totalSheets} sheet(s), waste {m.wastePercent.toFixed(1)}%,
                efficiency {m.efficiencyPercent.toFixed(1)}%
              </li>
            ))
          )}
        </ul>
      </section>

      <section className="rounded-2xl border-2 border-slate-300 bg-slate-50 p-4 sm:p-6 shadow-inner print:bg-white print:border-slate-400 print:shadow-none">
        <h2 className="text-xl font-bold text-slate-900 mb-2 print:text-black">
          Sheet layout
        </h2>
        <p className="text-sm text-slate-600 mb-3 max-w-3xl print:text-black leading-snug">
          Sheet fits the width of the box; aspect matches your stock ({result.sheetWidthMm}∶
          {result.sheetHeightMm} mm). Small parts are enlarged to at least ~20px when possible.
          Grey = offcuts; amber = kerf.
        </p>

        {hasLayout && (
          <div className="mb-4 rounded-xl border border-workshop-200 bg-workshop-50/90 px-4 py-3 shadow-sm print:bg-white print:border-slate-300">
            <p className="text-xs font-bold uppercase tracking-wide text-workshop-800 mb-2">
              Layout summary
            </p>
            <LayoutStatsStrip
              result={result}
              costLabel={costLabel}
              costSub={costSub}
            />
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_min(100%,320px)] gap-6 lg:gap-8 items-start">
          <div className="min-w-0 flex flex-col items-stretch">
            {hasLayout && (
              <div className="print:hidden flex flex-wrap items-center gap-2 mb-3 w-full">
                <span className="text-base font-semibold text-slate-600">Zoom</span>
                <button
                  type="button"
                  className="touch-manipulation min-h-[48px] min-w-[48px] rounded-lg border-2 border-slate-300 bg-white text-xl font-bold text-slate-800 hover:bg-slate-50 active:bg-slate-100"
                  aria-label="Zoom out"
                  onClick={() =>
                    setLayoutZoom((z) => Math.max(0.5, Math.round((z - 0.25) * 100) / 100))
                  }
                >
                  −
                </button>
                <span className="tabular-nums text-base font-semibold text-slate-800 min-w-[3.5rem] text-center">
                  {Math.round(layoutZoom * 100)}%
                </span>
                <button
                  type="button"
                  className="touch-manipulation min-h-[48px] min-w-[48px] rounded-lg border-2 border-slate-300 bg-white text-xl font-bold text-slate-800 hover:bg-slate-50 active:bg-slate-100"
                  aria-label="Zoom in"
                  onClick={() =>
                    setLayoutZoom((z) => Math.min(2.5, Math.round((z + 0.25) * 100) / 100))
                  }
                >
                  +
                </button>
                <button
                  type="button"
                  className="touch-manipulation min-h-[48px] px-3 text-base font-semibold text-workshop-800 hover:underline"
                  onClick={() => setLayoutZoom(1)}
                >
                  Reset
                </button>
              </div>
            )}
            <div
              ref={containerRef}
              className="w-full overflow-auto max-h-[min(72vh,920px)] rounded-xl border border-slate-200 bg-slate-100/80 p-1 sm:p-2 shadow-inner print:max-h-none print:overflow-visible print:border-slate-300 flex justify-center"
            >
              {hasLayout ? (
                <CuttingLayoutCanvas
                  result={result}
                  maxWidth={width}
                  zoom={layoutZoom}
                  className="rounded-lg bg-white min-w-[240px] max-w-full"
                />
              ) : (
                <p className="text-lg text-slate-600 p-4">
                  Add at least one valid part to see sheet layouts.
                </p>
              )}
            </div>
          </div>

          {hasLayout && (
            <aside className="print:hidden lg:sticky lg:top-24 max-h-[min(72vh,920px)] overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <SheetLayoutSidebar result={result} />
            </aside>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        <h2 className="text-xl font-bold text-slate-900 mb-2">Export</h2>
        <p className="text-slate-600 mb-6 sm:mb-8 max-w-2xl text-base sm:text-lg leading-relaxed">
          PDF uses a clean white layout with the same labels as on screen — suitable
          for the shop floor.
        </p>
        <div className="flex flex-col sm:flex-row flex-wrap gap-3 sm:gap-4">
          <button
            type="button"
            className={btnPrimary}
            disabled={!hasLayout}
            onClick={() =>
              downloadLayoutPdf(project.name, result, {
                costPerSheet:
                  costPerSheet > 0 ? costPerSheet : undefined,
                totalProjectCost:
                  totalProjectCost != null ? totalProjectCost : undefined,
              })
            }
          >
            PDF — cutting layout
          </button>
          <button
            type="button"
            className={btnSecondary}
            onClick={() =>
              downloadSummaryTxt(project.name, result, {
                costPerSheet:
                  costPerSheet > 0 ? costPerSheet : undefined,
                totalProjectCost:
                  totalProjectCost != null ? totalProjectCost : undefined,
              })
            }
          >
            Summary report (.txt)
          </button>
          <button
            type="button"
            className={btnSecondary}
            onClick={() => downloadBomCsv(project.name, project.parts)}
          >
            BOM spreadsheet (.csv)
          </button>
        </div>
      </section>
    </div>
  );
}

function LayoutStatsStrip({
  result,
  costLabel,
  costSub,
}: {
  result: OptimizationResult;
  costLabel: string;
  costSub: string;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between text-base print:border-slate-300">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:gap-x-6 sm:gap-y-2 tabular-nums text-slate-900 leading-snug">
        <span>
          <span className="font-semibold text-slate-500">Sheets</span>{" "}
          {result.totalSheets}
        </span>
        <span>
          <span className="font-semibold text-slate-500">Waste</span>{" "}
          {result.totalWastePercent.toFixed(1)}%
        </span>
        <span>
          <span className="font-semibold text-slate-500">Efficiency</span>{" "}
          {result.overallEfficiencyPercent.toFixed(1)}%
        </span>
        <span>
          <span className="font-semibold text-slate-500">Cost</span>{" "}
          {costLabel}
        </span>
      </div>
      <p className="text-sm text-slate-600 sm:text-right sm:max-w-md print:text-black leading-relaxed">
        {costSub}
      </p>
    </div>
  );
}

function PrimaryStat({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="rounded-xl bg-workshop-50 border border-workshop-200/80 px-4 py-5 sm:py-6">
      <div className="text-xs sm:text-sm font-bold uppercase tracking-wide text-workshop-800">
        {label}
      </div>
      <div className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900 mt-2 tabular-nums leading-tight">
        {value}
      </div>
      <div className="text-sm sm:text-base text-slate-600 mt-2 leading-snug">
        {sub}
      </div>
    </div>
  );
}
