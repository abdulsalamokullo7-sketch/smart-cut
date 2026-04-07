/** Default stock sheet (common MDF / plywood size). */
export const DEFAULT_SHEET_WIDTH_MM = 2440;
export const DEFAULT_SHEET_HEIGHT_MM = 1220;

export interface SheetDimensions {
  widthMm: number;
  heightMm: number;
}

export function sheetAreaMm2(s: SheetDimensions): number {
  return s.widthMm * s.heightMm;
}

/** Clamp to sensible workshop bounds. */
export function normalizeSheetDimensions(
  widthMm?: number,
  heightMm?: number
): SheetDimensions {
  const w =
    widthMm != null && Number.isFinite(widthMm) && widthMm > 0
      ? Math.min(8000, Math.max(50, widthMm))
      : DEFAULT_SHEET_WIDTH_MM;
  const h =
    heightMm != null && Number.isFinite(heightMm) && heightMm > 0
      ? Math.min(8000, Math.max(50, heightMm))
      : DEFAULT_SHEET_HEIGHT_MM;
  return { widthMm: w, heightMm: h };
}
