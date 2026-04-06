import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CuttingLayoutCanvas } from "@/components/CuttingLayoutCanvas";
import { optimizeCutting, type PartInput } from "@/engine/packing";
import { SHEET_HEIGHT_MM, SHEET_WIDTH_MM } from "@/engine/types";
import { downloadBomCsv } from "@/export/bomExport";
import { downloadLayoutPdf, downloadSummaryTxt } from "@/export/pdfExport";
import { useProjectStore } from "@/store/useProjectStore";

export function CuttingResults() {
  const { id } = useParams<{ id: string }>();
  const { hydrated, hydrate, getProject } = useProjectStore();
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(640);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setWidth(el.clientWidth);
    });
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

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

  const result = useMemo(() => optimizeCutting(inputs), [inputs]);

  if (!hydrated) {
    return (
      <div className="rounded-xl border border-workshop-200 bg-white p-8 text-center">
        Loading…
      </div>
    );
  }

  if (!id || !project) {
    return (
      <div className="rounded-xl border border-workshop-200 bg-white p-8">
        <p className="text-slate-600 mb-4">Project not found.</p>
        <Link to="/" className="text-workshop-700 font-medium hover:underline">
          Back to dashboard
        </Link>
      </div>
    );
  }

  const hasLayout = result.byMaterial.some((m) => m.sheets.length > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-workshop-900">
            Cutting results
          </h1>
          <p className="text-slate-600">{project.name}</p>
        </div>
        <Link
          to={`/project/${id}`}
          className="rounded-lg border border-workshop-400 text-workshop-900 px-4 py-2 text-sm font-medium hover:bg-workshop-50"
        >
          ← Edit parts
        </Link>
      </div>

      <section className="rounded-2xl border border-workshop-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-workshop-900 mb-4">Statistics</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Total sheets"
            value={String(result.totalSheets)}
            hint={`Sheet ${SHEET_WIDTH_MM}×${SHEET_HEIGHT_MM} mm`}
          />
          <StatCard
            label="Total waste"
            value={`${result.totalWastePercent.toFixed(1)}%`}
            hint="Across all materials"
          />
          <StatCard
            label="Efficiency"
            value={`${result.overallEfficiencyPercent.toFixed(1)}%`}
            hint="Part area / sheet area"
          />
          <StatCard
            label="Materials"
            value={String(result.byMaterial.length)}
            hint="Optimized groups"
          />
        </div>
        {result.oversizeParts.length > 0 && (
          <div
            className="mt-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
            role="status"
          >
            <div className="font-semibold mb-1">Oversize pieces (skipped)</div>
            <ul className="list-disc pl-5 space-y-1">
              {result.oversizeParts.map((o, i) => (
                <li key={`${o.name}-${i}`}>
                  {o.name}: {Math.round(o.widthMm)}×{Math.round(o.heightMm)} mm
                  ({o.material}) — larger than one sheet in both orientations.
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-workshop-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-workshop-900 mb-2">Per material</h2>
        <ul className="text-sm text-slate-700 space-y-2">
          {result.byMaterial.length === 0 ? (
            <li>No parts to optimize. Add parts in the editor.</li>
          ) : (
            result.byMaterial.map((m) => (
              <li key={m.material}>
                <span className="font-medium text-workshop-800">
                  {m.material}
                </span>
                : {m.totalSheets} sheet(s), waste{" "}
                {m.wastePercent.toFixed(1)}%, efficiency{" "}
                {m.efficiencyPercent.toFixed(1)}%
              </li>
            ))
          )}
        </ul>
      </section>

      <section className="rounded-2xl border border-workshop-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-workshop-900 mb-4">Layout</h2>
        <div ref={containerRef} className="w-full">
          {hasLayout ? (
            <CuttingLayoutCanvas
              ref={canvasRef}
              result={result}
              maxWidth={width}
              className="rounded-lg border border-workshop-100 bg-slate-50"
            />
          ) : (
            <p className="text-slate-600">
              Add at least one valid part to see sheet layouts.
            </p>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-workshop-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-workshop-900 mb-4">Export</h2>
        <p className="text-sm text-slate-600 mb-4">
          Offcuts are shown as grey areas on each sheet. Labels show part names
          and dimensions (↻ = rotated on the sheet).
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="rounded-lg bg-workshop-700 text-white px-4 py-2 text-sm font-semibold hover:bg-workshop-800 disabled:opacity-50"
            disabled={!hasLayout}
            onClick={() => {
              const c = canvasRef.current;
              if (!c) return;
              downloadLayoutPdf(c, project.name, result);
            }}
          >
            PDF layout
          </button>
          <button
            type="button"
            className="rounded-lg border border-workshop-500 text-workshop-900 px-4 py-2 text-sm font-semibold hover:bg-workshop-50"
            onClick={() => downloadSummaryTxt(project.name, result)}
          >
            Summary (.txt)
          </button>
          <button
            type="button"
            className="rounded-lg border border-workshop-500 text-workshop-900 px-4 py-2 text-sm font-semibold hover:bg-workshop-50"
            onClick={() => downloadBomCsv(project.name, project.parts)}
          >
            BOM (.csv)
          </button>
        </div>
      </section>
    </div>
  );
}

function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="rounded-xl border border-workshop-100 bg-workshop-50 px-4 py-3">
      <div className="text-xs uppercase tracking-wide text-slate-500">
        {label}
      </div>
      <div className="text-2xl font-bold text-workshop-900">{value}</div>
      <div className="text-xs text-slate-500 mt-1">{hint}</div>
    </div>
  );
}
