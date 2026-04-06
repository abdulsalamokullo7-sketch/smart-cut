import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useProjectStore } from "@/store/useProjectStore";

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
      <div className="rounded-xl border border-workshop-200 bg-white p-8 text-center text-slate-600">
        Loading projects…
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-workshop-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-workshop-900 mb-1">
          Project dashboard
        </h1>
        <p className="text-slate-600 mb-6">
          Create a project, add parts, then run the cutting optimizer. Data stays
          on this device.
        </p>
        <form
          onSubmit={onCreate}
          className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
        >
          <label className="flex-1 block">
            <span className="text-sm font-medium text-slate-700 mb-1 block">
              New project name
            </span>
            <input
              className="w-full rounded-lg border border-workshop-300 bg-workshop-50 px-4 py-3 text-lg outline-none focus:ring-2 focus:ring-workshop-500"
              placeholder="e.g. Bedroom wardrobe"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <button
            type="submit"
            className="rounded-lg bg-workshop-700 text-white font-semibold px-6 py-3 hover:bg-workshop-800 shadow"
          >
            Create project
          </button>
        </form>
      </section>

      <section>
        <h2 className="text-lg font-semibold text-workshop-900 mb-4">
          Saved projects
        </h2>
        {projects.length === 0 ? (
          <p className="text-slate-600">
            No projects yet. Create one above to get started.
          </p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {projects.map((p) => (
              <li
                key={p.id}
                className="rounded-xl border border-workshop-200 bg-white p-5 shadow-sm flex flex-col gap-3"
              >
                <div>
                  <div className="font-semibold text-lg text-workshop-900">
                    {p.name}
                  </div>
                  <div className="text-sm text-slate-500">
                    {p.parts.length} part{p.parts.length === 1 ? "" : "s"} ·
                    updated{" "}
                    {new Date(p.updatedAt).toLocaleString(undefined, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 mt-auto">
                  <Link
                    to={`/project/${p.id}`}
                    className="inline-flex items-center justify-center rounded-lg bg-workshop-600 text-white px-4 py-2 text-sm font-medium hover:bg-workshop-700"
                  >
                    Open / edit
                  </Link>
                  <Link
                    to={`/project/${p.id}/cutting`}
                    className="inline-flex items-center justify-center rounded-lg border border-workshop-400 text-workshop-800 px-4 py-2 text-sm font-medium hover:bg-workshop-50"
                  >
                    Cutting results
                  </Link>
                  <button
                    type="button"
                    className="inline-flex items-center justify-center rounded-lg text-red-700 px-4 py-2 text-sm font-medium hover:bg-red-50 ml-auto"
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
