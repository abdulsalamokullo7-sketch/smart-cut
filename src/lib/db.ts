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
