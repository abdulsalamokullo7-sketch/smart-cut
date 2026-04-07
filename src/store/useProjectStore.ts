import { create } from "zustand";
import { v4 as uuidv4 } from "uuid";
import {
  DEFAULT_SHEET_HEIGHT_MM,
  DEFAULT_SHEET_WIDTH_MM,
} from "@/engine/sheet";
import type { MaterialType } from "@/engine/types";
import { db, type ProjectPartRow, type ProjectRecord } from "@/lib/db";

interface ProjectState {
  projects: ProjectRecord[];
  hydrated: boolean;
  hydrate: () => Promise<void>;
  createProject: (name: string) => Promise<string>;
  renameProject: (id: string, name: string) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  getProject: (id: string) => ProjectRecord | undefined;
  saveProject: (project: ProjectRecord) => Promise<void>;
  addPart: (
    projectId: string,
    part: Omit<ProjectPartRow, "id">
  ) => Promise<void>;
  updatePart: (
    projectId: string,
    partId: string,
    patch: Partial<Omit<ProjectPartRow, "id">>
  ) => Promise<void>;
  removePart: (projectId: string, partId: string) => Promise<void>;
  duplicatePart: (projectId: string, partId: string) => Promise<void>;
}

async function persist(project: ProjectRecord): Promise<void> {
  await db.projects.put({ ...project, updatedAt: Date.now() });
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  projects: [],
  hydrated: false,

  hydrate: async () => {
    const rows = await db.projects.orderBy("updatedAt").reverse().toArray();
    set({
      projects: rows.map((row) => ({
        ...row,
        kerfMm: row.kerfMm ?? 3,
        sheetWidthMm: row.sheetWidthMm ?? DEFAULT_SHEET_WIDTH_MM,
        sheetHeightMm: row.sheetHeightMm ?? DEFAULT_SHEET_HEIGHT_MM,
        costPerSheet: row.costPerSheet ?? 0,
      })),
      hydrated: true,
    });
  },

  createProject: async (name: string) => {
    const id = uuidv4();
    const project: ProjectRecord = {
      id,
      name: name.trim() || "Untitled project",
      updatedAt: Date.now(),
      parts: [],
      kerfMm: 3,
      sheetWidthMm: DEFAULT_SHEET_WIDTH_MM,
      sheetHeightMm: DEFAULT_SHEET_HEIGHT_MM,
      costPerSheet: 0,
    };
    await persist(project);
    await get().hydrate();
    return id;
  },

  renameProject: async (id: string, name: string) => {
    const p = await db.projects.get(id);
    if (!p) return;
    await persist({ ...p, name: name.trim() || p.name });
    await get().hydrate();
  },

  deleteProject: async (id: string) => {
    await db.projects.delete(id);
    await get().hydrate();
  },

  getProject: (id: string) => get().projects.find((p) => p.id === id),

  saveProject: async (project: ProjectRecord) => {
    await persist(project);
    await get().hydrate();
  },

  addPart: async (projectId, part) => {
    const p = await db.projects.get(projectId);
    if (!p) return;
    const row: ProjectPartRow = {
      id: uuidv4(),
      ...part,
    };
    await persist({ ...p, parts: [...p.parts, row] });
    await get().hydrate();
  },

  updatePart: async (projectId, partId, patch) => {
    const p = await db.projects.get(projectId);
    if (!p) return;
    const parts = p.parts.map((x) =>
      x.id === partId ? { ...x, ...patch } : x
    );
    await persist({ ...p, parts });
    await get().hydrate();
  },

  removePart: async (projectId, partId) => {
    const p = await db.projects.get(projectId);
    if (!p) return;
    await persist({ ...p, parts: p.parts.filter((x) => x.id !== partId) });
    await get().hydrate();
  },

  duplicatePart: async (projectId, partId) => {
    const p = await db.projects.get(projectId);
    if (!p) return;
    const src = p.parts.find((x) => x.id === partId);
    if (!src) return;
    const copy: ProjectPartRow = {
      ...src,
      id: uuidv4(),
      name: `${src.name} (copy)`,
    };
    await persist({ ...p, parts: [...p.parts, copy] });
    await get().hydrate();
  },
}));

export function summarizeParts(parts: ProjectPartRow[]) {
  let totalArea = 0;
  let totalQty = 0;
  for (const pr of parts) {
    const q = Math.max(0, pr.quantity);
    totalQty += q;
    totalArea += pr.widthMm * pr.heightMm * q;
  }
  return { totalAreaMm2: totalArea, totalPieces: totalQty };
}

export function materialLabel(m: MaterialType): string {
  switch (m) {
    case "MDF":
      return "MDF";
    case "plywood":
      return "Plywood";
    case "block board":
      return "Block board";
    default:
      return m;
  }
}
