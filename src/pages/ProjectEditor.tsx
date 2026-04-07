import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  DEFAULT_SHEET_HEIGHT_MM,
  DEFAULT_SHEET_WIDTH_MM,
} from "@/engine/sheet";
import type { MaterialType } from "@/engine/types";
import {
  materialLabel,
  summarizeParts,
  useProjectStore,
} from "@/store/useProjectStore";
import { FurniturePreview } from "@/components/FurniturePreview.jsx";

const MATERIALS: MaterialType[] = ["MDF", "plywood", "block board"];

export function ProjectEditor() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    hydrated,
    hydrate,
    getProject,
    renameProject,
    saveProject,
    addPart,
    updatePart,
    removePart,
    duplicatePart,
  } = useProjectStore();

  const [form, setForm] = useState({
    name: "",
    widthMm: "",
    heightMm: "",
    quantity: "1",
    material: "MDF" as MaterialType,
  });
  const [projectTitle, setProjectTitle] = useState("");
  const [kerfDraft, setKerfDraft] = useState("3");
  const [sheetWDraft, setSheetWDraft] = useState(String(DEFAULT_SHEET_WIDTH_MM));
  const [sheetHDraft, setSheetHDraft] = useState(String(DEFAULT_SHEET_HEIGHT_MM));
  const [costDraft, setCostDraft] = useState("0");
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const project = id ? getProject(id) : undefined;
  const projectId = project?.id;
  const projectName = project?.name;
  const projectKerfMm = project?.kerfMm;
  const projectSheetW = project?.sheetWidthMm;
  const projectSheetH = project?.sheetHeightMm;
  const projectCostPerSheet = project?.costPerSheet;

  useEffect(() => {
    if (projectName != null) setProjectTitle(projectName);
  }, [projectId, projectName]);

  useEffect(() => {
    if (projectId == null) return;
    setKerfDraft(String(projectKerfMm ?? 3));
  }, [projectId, projectKerfMm]);

  useEffect(() => {
    if (projectId == null) return;
    setSheetWDraft(String(projectSheetW ?? DEFAULT_SHEET_WIDTH_MM));
    setSheetHDraft(String(projectSheetH ?? DEFAULT_SHEET_HEIGHT_MM));
    setCostDraft(String(projectCostPerSheet ?? 0));
  }, [projectId, projectSheetW, projectSheetH, projectCostPerSheet]);

  const summary = useMemo(
    () => (project ? summarizeParts(project.parts) : null),
    [project]
  );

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

  async function onAddPart(e: React.FormEvent) {
    e.preventDefault();
    if (!id) return;
    const w = Number(form.widthMm);
    const h = Number(form.heightMm);
    const q = Math.max(1, Math.floor(Number(form.quantity) || 1));
    if (!form.name.trim() || !Number.isFinite(w) || !Number.isFinite(h)) return;
    if (w <= 0 || h <= 0) return;
    await addPart(id, {
      name: form.name.trim(),
      widthMm: w,
      heightMm: h,
      quantity: q,
      material: form.material,
    });
    setForm((f) => ({
      ...f,
      name: "",
      widthMm: "",
      heightMm: "",
      quantity: "1",
    }));
  }

  return (
    <div className="space-y-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:gap-6">
        <div className="min-w-0 flex-1 max-w-2xl">
          <label className="block">
            <span className="text-sm font-semibold text-slate-700">Project name</span>
            <input
              className="mt-2 w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-3 text-xl sm:text-2xl font-bold text-slate-900 outline-none focus:border-workshop-500 focus:ring-0"
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
              onBlur={() => {
                if (!id || !project) return;
                const t = projectTitle.trim();
                if (t) void renameProject(id, t);
                else setProjectTitle(project.name);
              }}
            />
          </label>
          <p className="text-slate-600 mt-3 text-base sm:text-lg leading-relaxed">
            Add parts, then open cutting results.
          </p>
          <div className="mt-4 max-w-xs">
            <label className="block">
              <span className="text-sm font-medium text-slate-700">
                Kerf (cut thickness, mm)
              </span>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step={0.5}
                className="mt-1 w-full rounded-lg border border-workshop-300 bg-workshop-50 px-4 py-3 text-lg outline-none focus:ring-2 focus:ring-workshop-500"
                value={kerfDraft}
                onChange={(e) => setKerfDraft(e.target.value)}
                onBlur={() => {
                  if (!project) return;
                  const v = parseFloat(kerfDraft);
                  if (!Number.isFinite(v) || v < 0) {
                    setKerfDraft(String(project.kerfMm ?? 3));
                    return;
                  }
                  void saveProject({ ...project, kerfMm: v });
                }}
              />
            </label>
            <p className="text-xs text-slate-500 mt-1">
              Extra spacing between parts on the sheet (blade width).
            </p>
          </div>

          <div className="mt-6 max-w-4xl">
            <h3 className="text-sm font-semibold text-workshop-900 mb-3">
              Sheet stock & cost
            </h3>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block">
                <span className="text-sm font-medium text-slate-700">
                  Sheet width (mm)
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={50}
                  className="mt-1 w-full rounded-lg border border-workshop-300 bg-workshop-50 px-4 py-3 text-lg outline-none focus:ring-2 focus:ring-workshop-500"
                  value={sheetWDraft}
                  onChange={(e) => setSheetWDraft(e.target.value)}
                  onBlur={() => {
                    if (!project) return;
                    const v = parseFloat(sheetWDraft);
                    if (!Number.isFinite(v) || v < 50) {
                      setSheetWDraft(
                        String(project.sheetWidthMm ?? DEFAULT_SHEET_WIDTH_MM)
                      );
                      return;
                    }
                    void saveProject({
                      ...project,
                      sheetWidthMm: Math.min(8000, v),
                    });
                  }}
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">
                  Sheet height (mm)
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={50}
                  className="mt-1 w-full rounded-lg border border-workshop-300 bg-workshop-50 px-4 py-3 text-lg outline-none focus:ring-2 focus:ring-workshop-500"
                  value={sheetHDraft}
                  onChange={(e) => setSheetHDraft(e.target.value)}
                  onBlur={() => {
                    if (!project) return;
                    const v = parseFloat(sheetHDraft);
                    if (!Number.isFinite(v) || v < 50) {
                      setSheetHDraft(
                        String(project.sheetHeightMm ?? DEFAULT_SHEET_HEIGHT_MM)
                      );
                      return;
                    }
                    void saveProject({
                      ...project,
                      sheetHeightMm: Math.min(8000, v),
                    });
                  }}
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">
                  Cost per sheet
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step={0.01}
                  className="mt-1 w-full rounded-lg border border-workshop-300 bg-workshop-50 px-4 py-3 text-lg outline-none focus:ring-2 focus:ring-workshop-500"
                  value={costDraft}
                  onChange={(e) => setCostDraft(e.target.value)}
                  onBlur={() => {
                    if (!project) return;
                    const v = parseFloat(costDraft);
                    if (!Number.isFinite(v) || v < 0) {
                      setCostDraft(String(project.costPerSheet ?? 0));
                      return;
                    }
                    void saveProject({ ...project, costPerSheet: v });
                  }}
                />
                <span className="text-xs text-slate-500 mt-1 block">
                  Your currency; used for project total on results.
                </span>
              </label>
            </div>
            <p className="text-xs text-slate-500 mt-2">
              Default stock is {DEFAULT_SHEET_WIDTH_MM}×{DEFAULT_SHEET_HEIGHT_MM}{" "}
              mm.
            </p>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row flex-wrap gap-3 w-full sm:w-auto">
          <button
            type="button"
            className="touch-manipulation min-h-[52px] w-full sm:w-auto px-6 rounded-xl border-2 border-slate-300 text-base sm:text-lg font-semibold hover:bg-slate-50"
            onClick={() => navigate(-1)}
          >
            Back
          </button>
          <button
            type="button"
            className="touch-manipulation min-h-[52px] w-full sm:w-auto px-6 rounded-xl border-2 border-workshop-300 bg-white text-workshop-900 text-base sm:text-lg font-semibold hover:bg-workshop-50"
            onClick={() => setPreviewOpen(true)}
          >
            Preview Furniture
          </button>
          <Link
            to={`/project/${id}/cutting`}
            className="touch-manipulation min-h-[52px] w-full sm:w-auto px-8 inline-flex items-center justify-center rounded-xl bg-workshop-700 text-white text-base sm:text-lg font-semibold hover:bg-workshop-800 shadow"
          >
            View cutting plan
          </Link>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900 mb-5">Add part</h2>
          <form onSubmit={onAddPart} className="space-y-4">
            <label className="block">
              <span className="text-sm font-medium text-slate-700">Name</span>
              <input
                className="mt-1 w-full rounded-lg border border-workshop-300 bg-workshop-50 px-4 py-3 text-lg outline-none focus:ring-2 focus:ring-workshop-500"
                value={form.name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, name: e.target.value }))
                }
                placeholder="e.g. Side panel left"
                required
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-sm font-medium text-slate-700">
                  Width (mm)
                </span>
                <input
                  inputMode="decimal"
                  className="mt-1 w-full rounded-lg border border-workshop-300 bg-workshop-50 px-4 py-3 text-lg outline-none focus:ring-2 focus:ring-workshop-500"
                  value={form.widthMm}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, widthMm: e.target.value }))
                  }
                  required
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">
                  Height (mm)
                </span>
                <input
                  inputMode="decimal"
                  className="mt-1 w-full rounded-lg border border-workshop-300 bg-workshop-50 px-4 py-3 text-lg outline-none focus:ring-2 focus:ring-workshop-500"
                  value={form.heightMm}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, heightMm: e.target.value }))
                  }
                  required
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-sm font-medium text-slate-700">
                  Quantity
                </span>
                <input
                  inputMode="numeric"
                  className="mt-1 w-full rounded-lg border border-workshop-300 bg-workshop-50 px-4 py-3 text-lg outline-none focus:ring-2 focus:ring-workshop-500"
                  value={form.quantity}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, quantity: e.target.value }))
                  }
                  min={1}
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">
                  Material
                </span>
                <select
                  className="mt-1 w-full rounded-lg border border-workshop-300 bg-workshop-50 px-4 py-3 text-lg outline-none focus:ring-2 focus:ring-workshop-500"
                  value={form.material}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      material: e.target.value as MaterialType,
                    }))
                  }
                >
                  {MATERIALS.map((m) => (
                    <option key={m} value={m}>
                      {materialLabel(m)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <button
              type="submit"
              className="touch-manipulation w-full min-h-[52px] rounded-lg bg-workshop-600 text-white text-base font-semibold py-3 hover:bg-workshop-700"
            >
              Add to list
            </button>
          </form>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 shadow-sm flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-5">
            <h2 className="text-lg font-bold text-slate-900">Parts</h2>
            {summary && (
              <div className="text-sm text-slate-600 text-right">
                <div>
                  <span className="font-medium text-workshop-800">
                    {summary.totalPieces}
                  </span>{" "}
                  pieces
                </div>
                <div>
                  Total area:{" "}
                  <span className="font-medium text-workshop-800">
                    {(summary.totalAreaMm2 / 1_000_000).toFixed(3)} m²
                  </span>
                </div>
              </div>
            )}
          </div>

          <ul className="md:hidden space-y-4 pb-2">
            {project.parts.length === 0 && (
              <li className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-base text-slate-600">
                No parts yet. Use the form to add panels and shelves.
              </li>
            )}
            {project.parts.map((part) => (
              <li
                key={`m-${part.id}`}
                className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3"
              >
                <label className="block">
                  <span className="text-sm font-semibold text-slate-700">Name</span>
                  <input
                    className="mt-1 w-full rounded-lg border border-workshop-300 bg-white px-3 py-3 text-base outline-none focus:ring-2 focus:ring-workshop-500"
                    value={part.name}
                    onChange={(e) =>
                      void updatePart(id, part.id, { name: e.target.value })
                    }
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-sm font-medium text-slate-700">W (mm)</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      className="mt-1 w-full rounded-lg border border-workshop-300 bg-white px-3 py-3 text-base"
                      value={part.widthMm}
                      onChange={(e) =>
                        void updatePart(id, part.id, {
                          widthMm: Number(e.target.value),
                        })
                      }
                    />
                  </label>
                  <label className="block">
                    <span className="text-sm font-medium text-slate-700">H (mm)</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      className="mt-1 w-full rounded-lg border border-workshop-300 bg-white px-3 py-3 text-base"
                      value={part.heightMm}
                      onChange={(e) =>
                        void updatePart(id, part.id, {
                          heightMm: Number(e.target.value),
                        })
                      }
                    />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-sm font-medium text-slate-700">Qty</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      className="mt-1 w-full rounded-lg border border-workshop-300 bg-white px-3 py-3 text-base"
                      value={part.quantity}
                      onChange={(e) =>
                        void updatePart(id, part.id, {
                          quantity: Math.max(
                            1,
                            Math.floor(Number(e.target.value) || 1)
                          ),
                        })
                      }
                    />
                  </label>
                  <label className="block">
                    <span className="text-sm font-medium text-slate-700">Material</span>
                    <select
                      className="mt-1 w-full rounded-lg border border-workshop-300 bg-white px-3 py-3 text-base"
                      value={part.material}
                      onChange={(e) =>
                        void updatePart(id, part.id, {
                          material: e.target.value as MaterialType,
                        })
                      }
                    >
                      {MATERIALS.map((m) => (
                        <option key={m} value={m}>
                          {materialLabel(m)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="flex flex-col gap-2 pt-1">
                  <button
                    type="button"
                    className="touch-manipulation min-h-[48px] rounded-lg border border-workshop-300 text-workshop-800 font-semibold text-base hover:bg-workshop-50"
                    onClick={() => void duplicatePart(id, part.id)}
                  >
                    Duplicate
                  </button>
                  <button
                    type="button"
                    className="touch-manipulation min-h-[48px] rounded-lg border border-red-200 text-red-800 font-semibold text-base hover:bg-red-50"
                    onClick={() => {
                      if (confirm("Remove this part?"))
                        void removePart(id, part.id);
                    }}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <div className="hidden md:block overflow-x-auto flex-1 -mx-2">
            <table className="min-w-full text-base">
              <thead>
                <tr className="text-left text-slate-500 border-b border-workshop-200">
                  <th className="px-3 py-3 text-sm font-semibold">Name</th>
                  <th className="px-3 py-3 text-sm font-semibold">W×H (mm)</th>
                  <th className="px-3 py-3 text-sm font-semibold">Qty</th>
                  <th className="px-3 py-3 text-sm font-semibold">Material</th>
                  <th className="px-3 py-3 text-right text-sm font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {project.parts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-2 py-6 text-center text-slate-500"
                    >
                      No parts yet. Use the form to add panels and shelves.
                    </td>
                  </tr>
                ) : (
                  project.parts.map((part) => (
                    <tr
                      key={part.id}
                      className="border-b border-workshop-100 align-top"
                    >
                      <td className="px-3 py-3 font-medium text-slate-800">
                        <input
                          className="w-full min-w-[8rem] rounded border border-transparent hover:border-workshop-200 px-2 py-1.5 text-base"
                          value={part.name}
                          onChange={(e) =>
                            void updatePart(id, part.id, {
                              name: e.target.value,
                            })
                          }
                        />
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex gap-1 items-center">
                          <input
                            type="number"
                            className="w-16 sm:w-20 rounded border border-workshop-200 px-2 py-1.5 text-base min-h-[40px]"
                            value={part.widthMm}
                            onChange={(e) =>
                              void updatePart(id, part.id, {
                                widthMm: Number(e.target.value),
                              })
                            }
                          />
                          <span className="text-slate-400">×</span>
                          <input
                            type="number"
                            className="w-16 sm:w-20 rounded border border-workshop-200 px-2 py-1.5 text-base min-h-[40px]"
                            value={part.heightMm}
                            onChange={(e) =>
                              void updatePart(id, part.id, {
                                heightMm: Number(e.target.value),
                              })
                            }
                          />
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <input
                          type="number"
                          min={1}
                          className="w-16 rounded border border-workshop-200 px-2 py-1.5 text-base min-h-[40px]"
                          value={part.quantity}
                          onChange={(e) =>
                            void updatePart(id, part.id, {
                              quantity: Math.max(
                                1,
                                Math.floor(Number(e.target.value) || 1)
                              ),
                            })
                          }
                        />
                      </td>
                      <td className="px-3 py-3">
                        <select
                          className="rounded border border-workshop-200 px-2 py-1.5 text-base max-w-[9rem] min-h-[40px]"
                          value={part.material}
                          onChange={(e) =>
                            void updatePart(id, part.id, {
                              material: e.target.value as MaterialType,
                            })
                          }
                        >
                          {MATERIALS.map((m) => (
                            <option key={m} value={m}>
                              {materialLabel(m)}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          className="touch-manipulation text-workshop-700 font-medium hover:underline mr-3 min-h-[44px] px-1 inline-flex items-center"
                          onClick={() => void duplicatePart(id, part.id)}
                        >
                          Duplicate
                        </button>
                        <button
                          type="button"
                          className="touch-manipulation text-red-700 font-medium hover:underline min-h-[44px] px-1 inline-flex items-center"
                          onClick={() => {
                            if (confirm("Remove this part?"))
                              void removePart(id, part.id);
                          }}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {previewOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Furniture preview"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPreviewOpen(false);
          }}
        >
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]" />
          <div className="relative w-full max-w-5xl max-h-[88vh] overflow-auto rounded-2xl border border-slate-200 bg-slate-50 shadow-2xl">
            <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-6 py-4">
              <div className="min-w-0">
                <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Furniture Preview
                </div>
                <div className="text-lg sm:text-xl font-bold text-slate-900 truncate">
                  {project.name}
                </div>
                <p className="text-sm text-slate-600 mt-1">
                  Simple 2D helper view (top + front) based on your parts list.
                </p>
              </div>
              <button
                type="button"
                className="touch-manipulation min-h-[44px] px-4 rounded-xl border-2 border-slate-300 bg-white text-slate-900 font-semibold hover:bg-slate-50 shrink-0"
                onClick={() => setPreviewOpen(false)}
              >
                Close
              </button>
            </div>

            <div className="p-4 sm:p-6">
              <FurniturePreview parts={project.parts} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
