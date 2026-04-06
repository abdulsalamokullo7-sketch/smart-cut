export type MaterialType = "MDF" | "plywood" | "block board";

export const SHEET_WIDTH_MM = 2440;
export const SHEET_HEIGHT_MM = 1220;
export const SHEET_AREA_MM2 = SHEET_WIDTH_MM * SHEET_HEIGHT_MM;

export interface PlacedPart {
  partId: string;
  instanceIndex: number;
  name: string;
  material: MaterialType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotated: boolean;
}

export interface OffcutRect {
  x: number;
  y: number;
  width: number;
  height: number;
  area: number;
}

export interface PackedSheet {
  sheetIndex: number;
  material: MaterialType;
  placed: PlacedPart[];
  freeRects: OffcutRect[];
  usedArea: number;
  wastePercent: number;
}

export interface MaterialPackResult {
  material: MaterialType;
  sheets: PackedSheet[];
  totalSheets: number;
  totalPartsArea: number;
  totalSheetArea: number;
  wastePercent: number;
  efficiencyPercent: number;
}

export interface OversizePart {
  name: string;
  widthMm: number;
  heightMm: number;
  material: MaterialType;
}

export interface OptimizationResult {
  byMaterial: MaterialPackResult[];
  totalSheets: number;
  totalWastePercent: number;
  overallEfficiencyPercent: number;
  oversizeParts: OversizePart[];
}
