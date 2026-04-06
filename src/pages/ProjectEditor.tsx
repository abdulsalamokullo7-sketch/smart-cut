import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { MaterialType } from "@/engine/types";
import {
  materialLabel,
  summarizeParts,
  useProjectStore,
} from "@/store/useProjectStore";

const MATERIALS: MaterialType[] = ["MDF", "plywood", "block board"];

export function ProjectEditor() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    hydrated,
    hydrate,
    getProject,
    renameProject,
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

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const project = id ? getProject(id) : undefined;

  useEffect(() => {
    if (project) setProjectTitle(project.name);
  }, [project]);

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
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 max-w-xl">
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Project name</span>
            <input
              className="mt-1 w-full rounded-lg border border-workshop-300 bg-white px-4 py-2 text-2xl font-bold text-workshop-900 outline-none focus:ring-2 focus:ring-workshop-500"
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
          <p className="text-slate-600 mt-2">Add parts, then open cutting results.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50"
            onClick={() => navigate(-1)}
          >
            Back
          </button>
          <Link
            to={`/project/${id}/cutting`}
            className="rounded-lg bg-workshop-700 text-white px-4 py-2 text-sm font-semibold hover:bg-workshop-800 shadow"
          >
            View cutting plan
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-workshop-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-workshop-900 mb-4">Add part</h2>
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
              className="w-full rounded-lg bg-workshop-600 text-white font-semibold py-3 hover:bg-workshop-700"
            >
              Add to list
            </button>
          </form>
        </section>

        <section className="rounded-2xl border border-workshop-200 bg-white p-5 shadow-sm flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-semibold text-workshop-900">Parts</h2>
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

          <div className="overflow-x-auto flex-1 -mx-2">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500 border-b border-workshop-200">
                  <th className="px-2 py-2">Name</th>
                  <th className="px-2 py-2">W×H (mm)</th>
                  <th className="px-2 py-2">Qty</th>
                  <th className="px-2 py-2">Material</th>
                  <th className="px-2 py-2 text-right">Actions</th>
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
                      <td className="px-2 py-2 font-medium text-slate-800">
                        <input
                          className="w-full min-w-[8rem] rounded border border-transparent hover:border-workshop-200 px-1 py-0.5"
                          value={part.name}
                          onChange={(e) =>
                            void updatePart(id, part.id, {
                              name: e.target.value,
                            })
                          }
                        />
                      </td>
                      <td className="px-2 py-2">
                        <div className="flex gap-1">
                          <input
                            type="number"
                            className="w-16 rounded border border-workshop-200 px-1 py-0.5"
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
                            className="w-16 rounded border border-workshop-200 px-1 py-0.5"
                            value={part.heightMm}
                            onChange={(e) =>
                              void updatePart(id, part.id, {
                                heightMm: Number(e.target.value),
                              })
                            }
                          />
                        </div>
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="number"
                          min={1}
                          className="w-14 rounded border border-workshop-200 px-1 py-0.5"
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
                      <td className="px-2 py-2">
                        <select
                          className="rounded border border-workshop-200 px-1 py-0.5 max-w-[7rem]"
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
                      <td className="px-2 py-2 text-right whitespace-nowrap">
                        <button
                          type="button"
                          className="text-workshop-700 hover:underline mr-2"
                          onClick={() => void duplicatePart(id, part.id)}
                        >
                          Duplicate
                        </button>
                        <button
                          type="button"
                          className="text-red-700 hover:underline"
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
    </div>
  );
}
