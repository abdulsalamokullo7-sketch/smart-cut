import type { MaterialType } from "./types";
import {
  SHEET_AREA_MM2,
  SHEET_HEIGHT_MM,
  SHEET_WIDTH_MM,
  type MaterialPackResult,
  type OffcutRect,
  type OptimizationResult,
  type OversizePart,
  type PackedSheet,
  type PlacedPart,
} from "./types";

/** Internal rectangle for free-space tracking */
interface FreeRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PartInput {
  id: string;
  name: string;
  widthMm: number;
  heightMm: number;
  quantity: number;
  material: MaterialType;
}

interface FlatPart {
  partId: string;
  name: string;
  material: MaterialType;
  w: number;
  h: number;
  instanceIndex: number;
  area: number;
}

function clampPositive(n: number): number {
  return Math.max(0, n);
}

export function partFitsSheet(widthMm: number, heightMm: number): boolean {
  return (
    (widthMm <= SHEET_WIDTH_MM && heightMm <= SHEET_HEIGHT_MM) ||
    (heightMm <= SHEET_WIDTH_MM && widthMm <= SHEET_HEIGHT_MM)
  );
}

/** Guillotine split: right strip (full height remainder) + top strip above placed piece (left column only). */
function splitFreeRect(free: FreeRect, pw: number, ph: number): FreeRect[] {
  const next: FreeRect[] = [];
  const rw = clampPositive(free.w - pw);
  const rh = clampPositive(free.h - ph);
  if (rw > 0) {
    next.push({ x: free.x + pw, y: free.y, w: rw, h: free.h });
  }
  if (rh > 0) {
    next.push({ x: free.x, y: free.y + ph, w: pw, h: rh });
  }
  return next;
}

function normalizeFreeRects(free: FreeRect[]): FreeRect[] {
  return free.filter((r) => r.w > 0.5 && r.h > 0.5);
}

function tryPlaceInSheet(
  sheetFree: FreeRect[],
  part: FlatPart
): { placed: PlacedPart; newFree: FreeRect[] } | null {
  let best: {
    freeIdx: number;
    x: number;
    y: number;
    w: number;
    h: number;
    rotated: boolean;
    score: number;
  } | null = null;

  const sortedIdx = sheetFree
    .map((fr, i) => ({ i, fr, score: fr.y * 1_000_000 + fr.x }))
    .sort((a, b) => a.score - b.score);

  for (const { i, fr } of sortedIdx) {
    const orientations: { w: number; h: number; rotated: boolean }[] = [
      { w: part.w, h: part.h, rotated: false },
    ];
    if (part.w !== part.h) {
      orientations.push({ w: part.h, h: part.w, rotated: true });
    }
    for (const o of orientations) {
      if (o.w <= fr.w && o.h <= fr.h) {
        const score = fr.y * 1_000_000 + fr.x;
        if (
          !best ||
          score < best.score ||
          (score === best.score && !o.rotated && best.rotated)
        ) {
          best = {
            freeIdx: i,
            x: fr.x,
            y: fr.y,
            w: o.w,
            h: o.h,
            rotated: o.rotated,
            score,
          };
        }
      }
    }
  }

  if (!best) return null;

  const fr = sheetFree[best.freeIdx];
  const placed: PlacedPart = {
    partId: part.partId,
    instanceIndex: part.instanceIndex,
    name: part.name,
    material: part.material,
    x: best.x,
    y: best.y,
    width: best.w,
    height: best.h,
    rotated: best.rotated,
  };

  const without = sheetFree.filter((_, idx) => idx !== best!.freeIdx);
  const split = splitFreeRect(fr, best.w, best.h);
  return { placed, newFree: normalizeFreeRects([...without, ...split]) };
}

function packMaterial(parts: PartInput[]): MaterialPackResult {
  const material = parts[0]?.material ?? "MDF";
  const flat: FlatPart[] = [];
  for (const p of parts) {
    for (let q = 0; q < p.quantity; q++) {
      const w = Math.max(0, p.widthMm);
      const h = Math.max(0, p.heightMm);
      if (w <= 0 || h <= 0) continue;
      if (!partFitsSheet(w, h)) continue;
      flat.push({
        partId: p.id,
        name: p.name,
        material: p.material,
        w,
        h,
        instanceIndex: q,
        area: w * h,
      });
    }
  }

  flat.sort((a, b) => b.area - a.area || Math.max(b.w, b.h) - Math.max(a.w, a.h));

  const sheets: PackedSheet[] = [];
  let currentFree: FreeRect[] = [
    { x: 0, y: 0, w: SHEET_WIDTH_MM, h: SHEET_HEIGHT_MM },
  ];
  let currentPlaced: PlacedPart[] = [];
  let sheetIndex = 0;

  const flushSheet = () => {
    const usedArea = currentPlaced.reduce((s, r) => s + r.width * r.height, 0);
    const wastePercent =
      SHEET_AREA_MM2 > 0
        ? ((SHEET_AREA_MM2 - usedArea) / SHEET_AREA_MM2) * 100
        : 0;
    const freeRects: OffcutRect[] = currentFree.map((r) => ({
      x: r.x,
      y: r.y,
      width: r.w,
      height: r.h,
      area: r.w * r.h,
    }));
    sheets.push({
      sheetIndex: sheetIndex + 1,
      material,
      placed: currentPlaced,
      freeRects,
      usedArea,
      wastePercent,
    });
    sheetIndex++;
    currentPlaced = [];
    currentFree = [{ x: 0, y: 0, w: SHEET_WIDTH_MM, h: SHEET_HEIGHT_MM }];
  };

  for (const part of flat) {
    let placed = tryPlaceInSheet(currentFree, part);
    if (!placed && currentPlaced.length > 0) {
      flushSheet();
      placed = tryPlaceInSheet(currentFree, part);
    }
    if (!placed) continue;
    currentPlaced.push(placed.placed);
    currentFree = placed.newFree;
  }

  if (currentPlaced.length > 0) {
    flushSheet();
  }

  const totalPartsArea = flat.reduce((s, p) => s + p.area, 0);
  const totalSheetArea = sheets.length * SHEET_AREA_MM2;
  const wastePercent =
    totalSheetArea > 0
      ? ((totalSheetArea - totalPartsArea) / totalSheetArea) * 100
      : 0;
  const efficiencyPercent =
    totalSheetArea > 0 ? (totalPartsArea / totalSheetArea) * 100 : 0;

  return {
    material,
    sheets,
    totalSheets: sheets.length,
    totalPartsArea,
    totalSheetArea,
    wastePercent,
    efficiencyPercent,
  };
}

export function optimizeCutting(parts: PartInput[]): OptimizationResult {
  const byMat = new Map<MaterialType, PartInput[]>();
  const oversizeParts: OversizePart[] = [];
  for (const p of parts) {
    const w = p.widthMm;
    const h = p.heightMm;
    if (w <= 0 || h <= 0 || p.quantity <= 0) continue;
    for (let q = 0; q < p.quantity; q++) {
      if (!partFitsSheet(w, h)) {
        oversizeParts.push({
          name: p.name,
          widthMm: w,
          heightMm: h,
          material: p.material,
        });
      }
    }
    const list = byMat.get(p.material) ?? [];
    list.push(p);
    byMat.set(p.material, list);
  }

  const materials: MaterialType[] = ["MDF", "plywood", "block board"];
  const byMaterial: MaterialPackResult[] = [];
  let totalSheets = 0;
  let weightedWaste = 0;
  let weightedSheetArea = 0;
  let totalPartsAll = 0;

  for (const m of materials) {
    const list = byMat.get(m);
    if (!list || list.length === 0) continue;
    const res = packMaterial(list);
    if (res.totalPartsArea <= 0) continue;
    byMaterial.push(res);
    totalSheets += res.totalSheets;
    weightedWaste += res.wastePercent * res.totalSheetArea;
    weightedSheetArea += res.totalSheetArea;
    totalPartsAll += res.totalPartsArea;
  }

  const totalWastePercent =
    weightedSheetArea > 0 ? weightedWaste / weightedSheetArea : 0;
  const overallEfficiencyPercent =
    weightedSheetArea > 0 ? (totalPartsAll / weightedSheetArea) * 100 : 0;

  return {
    byMaterial,
    totalSheets,
    totalWastePercent,
    overallEfficiencyPercent,
    oversizeParts,
  };
}
