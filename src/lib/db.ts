import Dexie, { type Table } from "dexie";
import type { MaterialType } from "@/engine/types";

export interface ProjectPartRow {
  id: string;
  name: string;
  widthMm: number;
  heightMm: number;
  quantity: number;
  material: MaterialType;
}

export interface ProjectRecord {
  id: string;
  name: string;
  updatedAt: number;
  parts: ProjectPartRow[];
  /** Saw blade kerf (mm). Omitted on legacy rows → treated as 3 in the store. */
  kerfMm?: number;
  /** Sheet stock size (mm). Defaults 2440×1220. */
  sheetWidthMm?: number;
  sheetHeightMm?: number;
  /** Cost per sheet (same currency you use everywhere). */
  costPerSheet?: number;
}

class SmartcutDB extends Dexie {
  projects!: Table<ProjectRecord, string>;

  constructor() {
    super("smartcut-db");
    this.version(1).stores({
      projects: "id, updatedAt, name",
    });
  }
}

export const db = new SmartcutDB();
