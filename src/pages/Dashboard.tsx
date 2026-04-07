import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useProjectStore } from "@/store/useProjectStore";

const btnPrimary =
  "touch-manipulation min-h-[52px] w-full sm:w-auto px-6 sm:px-8 rounded-xl bg-workshop-700 text-white text-base sm:text-lg font-semibold shadow hover:bg-workshop-800 active:bg-workshop-900 transition-colors inline-flex items-center justify-center";
const btnCard =
  "touch-manipulation min-h-[48px] flex-1 sm:flex-none min-w-0 px-4 sm:px-5 rounded-xl inline-flex items-center justify-center text-base font-semibold transition-colors";
const btnDanger =
  "touch-manipulation min-h-[48px] px-4 rounded-xl text-base font-medium text-red-700 hover:bg-red-50 w-full sm:w-auto";

export function Dashboard() {
  const { projects, hydrated, hydrate, createProject, deleteProject } =
    useProjectStore();
  const [name, setName] = useState("");

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    await createProject(n);
    setName("");
  }

  if (!hydrated) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-lg text-slate-600">
        Loading projects…
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8 shadow-sm">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-2 leading-tight">
          Projects
        </h1>
        <p className="text-slate-600 text-base sm:text-lg mb-6 sm:mb-8 max-w-2xl leading-relaxed">
          Create a job, add parts, then open cutting results. Everything stays on
          this computer.
        </p>
        <form
          onSubmit={onCreate}
          className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-end max-w-3xl"
        >
          <label className="flex-1 block">
            <span className="text-sm font-semibold text-slate-700 mb-2 block">
              New project name
            </span>
            <input
              className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-4 py-4 text-base sm:text-lg outline-none focus:border-workshop-500 focus:ring-0 transition-colors"
              placeholder="e.g. Kitchen cabinets"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <button type="submit" className={btnPrimary}>
            Create project
          </button>
        </form>
      </section>

      <section>
        <h2 className="text-lg sm:text-xl font-bold text-slate-800 mb-5">
          Saved projects
        </h2>
        {projects.length === 0 ? (
          <p className="text-slate-600 text-base sm:text-lg leading-relaxed">
            No projects yet. Create one above.
          </p>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2">
            {projects.map((p) => (
              <li
                key={p.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm flex flex-col gap-5"
              >
                <div>
                  <div className="font-bold text-lg sm:text-xl text-slate-900 break-words">
                    {p.name}
                  </div>
                  <div className="text-sm text-slate-500 mt-1 leading-relaxed">
                    {p.parts.length} part{p.parts.length === 1 ? "" : "s"} ·
                    updated{" "}
                    {new Date(p.updatedAt).toLocaleString(undefined, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row flex-wrap gap-3 mt-auto">
                  <Link
                    to={`/project/${p.id}`}
                    className={`${btnCard} bg-workshop-600 text-white hover:bg-workshop-700`}
                  >
                    Open / edit
                  </Link>
                  <Link
                    to={`/project/${p.id}/cutting`}
                    className={`${btnCard} border-2 border-workshop-500 text-workshop-900 hover:bg-workshop-50`}
                  >
                    Cutting results
                  </Link>
                  <button
                    type="button"
                    className={`${btnDanger} sm:ml-auto`}
                    onClick={() => {
                      if (
                        confirm(
                          `Delete project "${p.name}"? This cannot be undone.`
                        )
                      )
                        void deleteProject(p.id);
                    }}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
