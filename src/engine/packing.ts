/**
 * 2D guillotine bin packer with best-area-fit placement.
 *
 * Kerf model (single kerf between parts, not double-counted):
 * - Usable sheet is inset by `kerfMm` on all four sides (trim / first cut from stock).
 * - Each placed piece reserves nominal width+kerf by height+kerf in the free rectangle
 *   (extra kerf to the right and bottom of the nominal rectangle in +x / +y).
 * - Splitting removes that block; the next piece starts after one kerf gap from the
 *   previous nominal edge. Adjacent pieces therefore share exactly one kerf thickness.
 */
import type { MaterialType } from "./types";
import type { SheetDimensions } from "./sheet";
import { sheetAreaMm2 } from "./sheet";
import type {
  MaterialPackResult,
  OffcutRect,
  OptimizationResult,
  OversizePart,
  PackedSheet,
  PlacedPart,
} from "./types";

/** Epsilon for mm geometry checks (sub-micron). */
const GEOM_EPS = 1e-6;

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
  nominalW: number;
  nominalH: number;
  w: number;
  h: number;
  instanceIndex: number;
  area: number;
}

function clampPositive(n: number): number {
  return Math.max(0, n);
}

/**
 * Validates that packed footprints [x, x+w+k)×[y, y+h+k) do not overlap and stay
 * inside the usable area. Throws if the layout is inconsistent with the packer.
 */
export function validatePackedLayout(
  sheets: PackedSheet[],
  sheet: SheetDimensions,
  kerfMm: number
): void {
  const W = sheet.widthMm;
  const H = sheet.heightMm;
  const k = Math.max(0, kerfMm);

  for (const sh of sheets) {
    const placed = sh.placed;
    for (let i = 0; i < placed.length; i++) {
      const a = placed[i];
      const ax1 = a.x + a.width + k;
      const ay1 = a.y + a.height + k;

      if (k > 0) {
        if (a.x < k - GEOM_EPS || a.y < k - GEOM_EPS) {
          throw new Error(
            `SmartCut packing: part "${a.name}" violates inner margin (kerf=${k} mm).`
          );
        }
        if (ax1 > W - k + GEOM_EPS || ay1 > H - k + GEOM_EPS) {
          throw new Error(
            `SmartCut packing: part "${a.name}" extends past usable sheet (kerf=${k} mm).`
          );
        }
      } else {
        if (a.x < -GEOM_EPS || a.y < -GEOM_EPS) {
          throw new Error(`SmartCut packing: part "${a.name}" has negative position.`);
        }
        if (a.x + a.width > W + GEOM_EPS || a.y + a.height > H + GEOM_EPS) {
          throw new Error(
            `SmartCut packing: part "${a.name}" extends past sheet bounds.`
          );
        }
      }

      for (let j = i + 1; j < placed.length; j++) {
        const b = placed[j];
        const bx1 = b.x + b.width + k;
        const by1 = b.y + b.height + k;
        const overlap =
          a.x < bx1 - GEOM_EPS &&
          b.x < ax1 - GEOM_EPS &&
          a.y < by1 - GEOM_EPS &&
          b.y < ay1 - GEOM_EPS;
        if (overlap) {
          throw new Error(
            `SmartCut packing: footprint overlap between "${a.name}" and "${b.name}" (kerf=${k} mm).`
          );
        }
      }
    }
  }
}

export function partFitsSheet(
  widthMm: number,
  heightMm: number,
  sheet: SheetDimensions
): boolean {
  const W = sheet.widthMm;
  const H = sheet.heightMm;
  return (
    (widthMm <= W && heightMm <= H) || (heightMm <= W && widthMm <= H)
  );
}

export function partFitsSheetWithKerf(
  widthMm: number,
  heightMm: number,
  kerfMm: number,
  sheet: SheetDimensions
): boolean {
  const k = Math.max(0, kerfMm);
  const we = widthMm + k;
  const he = heightMm + k;
  const W = sheet.widthMm;
  const H = sheet.heightMm;
  if (k <= 0) {
    return partFitsSheet(widthMm, heightMm, sheet);
  }
  const uW = W - 2 * k;
  const uH = H - 2 * k;
  if (uW <= 0 || uH <= 0) return false;
  return (
    (we <= uW && he <= uH) ||
    (he <= uW && we <= uH)
  );
}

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

function dedupeFreeRects(free: FreeRect[]): FreeRect[] {
  const seen = new Set<string>();
  const out: FreeRect[] = [];
  for (const r of free) {
    const key = `${Math.round(r.x * 100)}:${Math.round(r.y * 100)}:${Math.round(r.w * 100)}:${Math.round(r.h * 100)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(r);
  }
  return out;
}

function bestFitPlaceInSheet(
  sheetFree: FreeRect[],
  part: FlatPart
): { placed: PlacedPart; newFree: FreeRect[] } | null {
  const orientations: { w: number; h: number; rotated: boolean }[] = [
    { w: part.w, h: part.h, rotated: false },
  ];
  if (part.w !== part.h) {
    orientations.push({ w: part.h, h: part.w, rotated: true });
  }

  let best: {
    freeIdx: number;
    x: number;
    y: number;
    w: number;
    h: number;
    rotated: boolean;
    score: number;
  } | null = null;

  for (let i = 0; i < sheetFree.length; i++) {
    const fr = sheetFree[i];
    const frArea = fr.w * fr.h;

    for (const o of orientations) {
      if (o.w > fr.w || o.h > fr.h) continue;

      const effArea = o.w * o.h;
      const leftover = frArea - effArea;
      const score =
        leftover * 1e15 +
        fr.y * 1e9 +
        fr.x * 1e3 +
        i * 0.1 +
        (o.rotated ? 0.05 : 0);

      if (!best || score < best.score) {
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

  if (!best) return null;

  const fr = sheetFree[best.freeIdx];
  const nw = best.rotated ? part.nominalH : part.nominalW;
  const nh = best.rotated ? part.nominalW : part.nominalH;

  const placed: PlacedPart = {
    partId: part.partId,
    instanceIndex: part.instanceIndex,
    name: part.name,
    material: part.material,
    x: best.x,
    y: best.y,
    width: nw,
    height: nh,
    rotated: best.rotated,
  };

  const without = sheetFree.filter((_, idx) => idx !== best!.freeIdx);
  const split = splitFreeRect(fr, best.w, best.h);
  const merged = dedupeFreeRects(
    normalizeFreeRects([...without, ...split])
  );
  return { placed, newFree: merged };
}

function initialFreeRects(kerfMm: number, sheet: SheetDimensions): FreeRect[] {
  const k = Math.max(0, kerfMm);
  const W = sheet.widthMm;
  const H = sheet.heightMm;
  if (k <= 0) {
    return [{ x: 0, y: 0, w: W, h: H }];
  }
  const uW = W - 2 * k;
  const uH = H - 2 * k;
  if (uW <= 0 || uH <= 0) {
    return [];
  }
  return [{ x: k, y: k, w: uW, h: uH }];
}

function sortFlatParts(flat: FlatPart[]): void {
  flat.sort((a, b) => {
    if (b.area !== a.area) return b.area - a.area;
    const la = Math.max(a.nominalW, a.nominalH);
    const lb = Math.max(b.nominalW, b.nominalH);
    if (lb !== la) return lb - la;
    return Math.max(b.w, b.h) - Math.max(a.w, a.h);
  });
}

function packMaterial(
  parts: PartInput[],
  kerfMm: number,
  sheet: SheetDimensions
): MaterialPackResult {
  const material = parts[0]?.material ?? "MDF";
  const k = Math.max(0, kerfMm);
  const flat: FlatPart[] = [];
  const sheetArea = sheetAreaMm2(sheet);

  for (const p of parts) {
    for (let q = 0; q < p.quantity; q++) {
      const nw = Math.max(0, p.widthMm);
      const nh = Math.max(0, p.heightMm);
      if (nw <= 0 || nh <= 0) continue;
      if (!partFitsSheetWithKerf(nw, nh, k, sheet)) continue;
      const we = nw + k;
      const he = nh + k;
      flat.push({
        partId: p.id,
        name: p.name,
        material: p.material,
        nominalW: nw,
        nominalH: nh,
        w: we,
        h: he,
        instanceIndex: q,
        area: nw * nh,
      });
    }
  }

  sortFlatParts(flat);

  const startFree = initialFreeRects(kerfMm, sheet);
  const sheets: PackedSheet[] = [];
  const unplaced: FlatPart[] = [];
  let currentFree: FreeRect[] = startFree.length ? [...startFree] : [];
  let currentPlaced: PlacedPart[] = [];
  let sheetIndex = 0;

  const flushSheet = () => {
    // Nominal part areas (finished pieces) on this sheet, mm².
    const usedArea = currentPlaced.reduce((s, r) => s + r.width * r.height, 0);
    // Waste % = (unused area / total sheet area) × 100; unused = full sheet − parts.
    const unusedArea = Math.max(0, sheetArea - usedArea);
    const wastePercent =
      sheetArea > 0 ? (unusedArea / sheetArea) * 100 : 0;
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
    currentFree = initialFreeRects(kerfMm, sheet);
  };

  for (const part of flat) {
    let placed = bestFitPlaceInSheet(currentFree, part);
    if (!placed && currentPlaced.length > 0) {
      flushSheet();
      placed = bestFitPlaceInSheet(currentFree, part);
    }
    if (!placed) {
      unplaced.push(part);
      continue;
    }
    currentPlaced.push(placed.placed);
    currentFree = placed.newFree;
  }

  if (currentPlaced.length > 0) {
    flushSheet();
  }

  const totalPartsArea = sheets.reduce(
    (s, sh) =>
      s + sh.placed.reduce((t, p) => t + p.width * p.height, 0),
    0
  );
  const totalSheetArea = sheets.length * sheetArea;
  const unusedArea = Math.max(0, totalSheetArea - totalPartsArea);
  const wastePercent =
    totalSheetArea > 0 ? (unusedArea / totalSheetArea) * 100 : 0;
  const efficiencyPercent =
    totalSheetArea > 0 ? (totalPartsArea / totalSheetArea) * 100 : 0;

  const unplacedParts: OversizePart[] = unplaced.map((u) => ({
    name: u.name,
    widthMm: u.nominalW,
    heightMm: u.nominalH,
    material: u.material,
  }));

  validatePackedLayout(sheets, sheet, kerfMm);

  return {
    material,
    sheets,
    totalSheets: sheets.length,
    totalPartsArea,
    totalSheetArea,
    wastePercent,
    efficiencyPercent,
    unplacedParts,
  };
}

export function optimizeCutting(
  parts: PartInput[],
  kerfMm: number = 3,
  sheet: SheetDimensions
): OptimizationResult {
  const k = Number.isFinite(kerfMm) ? Math.max(0, kerfMm) : 3;
  const W = sheet.widthMm;
  const H = sheet.heightMm;

  let totalPieceCount = 0;
  let totalMaterialAreaMm2 = 0;
  for (const p of parts) {
    const w = p.widthMm;
    const h = p.heightMm;
    const q = p.quantity;
    if (w <= 0 || h <= 0 || q <= 0) continue;
    totalPieceCount += q;
    totalMaterialAreaMm2 += w * h * q;
  }

  const byMat = new Map<MaterialType, PartInput[]>();
  const oversizeParts: OversizePart[] = [];
  for (const p of parts) {
    const w = p.widthMm;
    const h = p.heightMm;
    if (w <= 0 || h <= 0 || p.quantity <= 0) continue;
    for (let q = 0; q < p.quantity; q++) {
      if (!partFitsSheetWithKerf(w, h, k, sheet)) {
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
  let totalSheetAreaMm2 = 0;
  let totalPlacedPartsAreaMm2 = 0;

  for (const m of materials) {
    const list = byMat.get(m);
    if (!list || list.length === 0) continue;
    const res = packMaterial(list, k, sheet);
    for (const u of res.unplacedParts) {
      oversizeParts.push(u);
    }
    if (res.totalPartsArea <= 0) continue;
    byMaterial.push(res);
    totalSheets += res.totalSheets;
    totalSheetAreaMm2 += res.totalSheetArea;
    totalPlacedPartsAreaMm2 += res.totalPartsArea;
  }

  const totalUnusedAreaMm2 = Math.max(0, totalSheetAreaMm2 - totalPlacedPartsAreaMm2);
  const totalWastePercent =
    totalSheetAreaMm2 > 0
      ? (totalUnusedAreaMm2 / totalSheetAreaMm2) * 100
      : 0;
  const overallEfficiencyPercent =
    totalSheetAreaMm2 > 0
      ? (totalPlacedPartsAreaMm2 / totalSheetAreaMm2) * 100
      : 0;

  return {
    kerfMm: k,
    sheetWidthMm: W,
    sheetHeightMm: H,
    totalPieceCount,
    totalMaterialAreaMm2,
    byMaterial,
    totalSheets,
    totalWastePercent,
    overallEfficiencyPercent,
    oversizeParts,
  };
}
