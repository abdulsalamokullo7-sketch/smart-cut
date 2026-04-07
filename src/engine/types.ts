export type MaterialType = "MDF" | "plywood" | "block board";

/** @deprecated Use DEFAULT_SHEET_* from ./sheet or project sheet settings */
export const SHEET_WIDTH_MM = 2440;
/** @deprecated Use DEFAULT_SHEET_* from ./sheet or project sheet settings */
export const SHEET_HEIGHT_MM = 1220;
/** @deprecated Use sheetAreaMm2 from ./sheet */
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
  /** (Unused ÷ this sheet’s full area) × 100; unused = sheet − nominal parts on sheet. */
  wastePercent: number;
}

export interface MaterialPackResult {
  material: MaterialType;
  sheets: PackedSheet[];
  totalSheets: number;
  /** Nominal area (mm²) of parts that were actually placed. */
  totalPartsArea: number;
  totalSheetArea: number;
  /** (Unused ÷ total sheet area) × 100; unused = sheets − nominal parts placed. */
  wastePercent: number;
  /** (Nominal parts area ÷ total sheet area) × 100. */
  efficiencyPercent: number;
  /** Passed pre-check but could not be placed (e.g. guillotine could not fit). */
  unplacedParts: OversizePart[];
}

export interface OversizePart {
  name: string;
  widthMm: number;
  heightMm: number;
  material: MaterialType;
}

export interface OptimizationResult {
  kerfMm: number;
  sheetWidthMm: number;
  sheetHeightMm: number;
  /** Sum of part quantities (pieces requested). */
  totalPieceCount: number;
  /** Sum of nominal part areas (mm²) for all pieces. */
  totalMaterialAreaMm2: number;
  byMaterial: MaterialPackResult[];
  totalSheets: number;
  /**
   * (Unused sheet area ÷ total sheet area) × 100 across all used stock.
   * Unused = full sheet area minus nominal part areas placed.
   */
  totalWastePercent: number;
  /** (Nominal part area ÷ total sheet area) × 100 for placed pieces only. */
  overallEfficiencyPercent: number;
  oversizeParts: OversizePart[];
}
