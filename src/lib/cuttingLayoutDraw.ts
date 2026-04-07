/**
 * Shared canvas drawing for cutting layouts (screen + high-res PDF export).
 * Sheet aspect ratio (e.g. 2440∶1220 = 2∶1) is preserved via uniform scale.
 */
import type { OptimizationResult, PackedSheet } from "@/engine/types";
import { workshopPartColor } from "@/export/partColors";

/** Horizontal padding inside canvas (px). */
const PAD_X = 10;
const PAD_Y = 10;
const GAP_BETWEEN_SHEETS_PX = 20;
/** Space reserved for two-line sheet header (px). */
const SHEET_TITLE_BLOCK = 42;
/** Nominal part side must be at least this many screen pixels when possible. */
const MIN_PART_PX = 20;
/** Kerf gap drawn at least this wide (px), capped for screen. */
const KERF_VIS_MIN_PX = 2;
const KERF_VIS_MAX_PX = 4;

const KERF_FILL_SCREEN = "rgba(254, 243, 199, 0.88)";
const KERF_STROKE_SCREEN = "rgba(217, 119, 6, 0.65)";
const KERF_FILL_PRINT = "rgba(255, 251, 235, 0.98)";
const KERF_STROKE_PRINT = "rgba(180, 83, 9, 0.5)";
const OFFCUT_FILL_SCREEN = "rgba(226, 232, 240, 0.6)";
const OFFCUT_FILL_PRINT = "rgba(241, 245, 249, 0.95)";
const SHEET_BG_SCREEN = "#ffffff";
const SHEET_BG_PRINT = "#ffffff";
const PAGE_BG_SCREEN = "#f8fafc";
const PAGE_BG_PRINT = "#ffffff";

export interface CuttingLayoutDrawOptions {
  result: OptimizationResult;
  /** CSS pixels — width available for drawing */
  maxWidth: number;
  zoom?: number;
  variant?: "screen" | "print";
  dpr?: number;
}

function innerDrawWidth(maxWidth: number, zoom: number): number {
  return Math.max(80, maxWidth - PAD_X * 2) * zoom;
}

/** Scale (px/mm) so sheet fits width; boost so smallest part side ≥ MIN_PART_PX when possible. */
function scaleForSheet(
  sheet: PackedSheet,
  sheetWidthMm: number,
  innerW: number
): number {
  const scaleFit = innerW / sheetWidthMm;
  if (sheet.placed.length === 0) return scaleFit;
  let minPartMm = Infinity;
  for (const p of sheet.placed) {
    minPartMm = Math.min(minPartMm, Math.min(p.width, p.height));
  }
  if (!Number.isFinite(minPartMm) || minPartMm <= 0) return scaleFit;
  const scaleForMinPart = MIN_PART_PX / minPartMm;
  return Math.min(Math.max(scaleFit, scaleForMinPart), scaleFit * 6);
}

export function cuttingLayoutCssSize(options: CuttingLayoutDrawOptions): {
  cssW: number;
  cssH: number;
} {
  const { result, maxWidth, zoom = 1 } = options;
  const sheetW = result.sheetWidthMm;
  const sheetH = result.sheetHeightMm;
  const innerW = innerDrawWidth(maxWidth, zoom);
  let totalH = PAD_Y;
  for (const m of result.byMaterial) {
    for (const sheet of m.sheets) {
      const scale = scaleForSheet(sheet, sheetW, innerW);
      totalH += SHEET_TITLE_BLOCK + sheetH * scale + GAP_BETWEEN_SHEETS_PX;
    }
  }
  totalH += PAD_Y;
  return { cssW: maxWidth, cssH: Math.ceil(totalH) };
}

export function renderCuttingLayoutToCanvas(
  canvas: HTMLCanvasElement,
  options: CuttingLayoutDrawOptions
): void {
  const {
    result,
    maxWidth,
    zoom = 1,
    variant = "screen",
    dpr = Math.min(typeof window !== "undefined" ? window.devicePixelRatio || 1 : 2, 2),
  } = options;

  if (maxWidth < 80) return;

  const sheetW = result.sheetWidthMm;
  const sheetH = result.sheetHeightMm;
  const innerW = innerDrawWidth(maxWidth, zoom);

  const { cssW, cssH } = cuttingLayoutCssSize(options);

  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  canvas.width = Math.floor(cssW * dpr);
  canvas.height = Math.floor(cssH * dpr);

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);

  const pageBg = variant === "print" ? PAGE_BG_PRINT : PAGE_BG_SCREEN;
  ctx.fillStyle = pageBg;
  ctx.fillRect(0, 0, cssW, cssH);

  let y = PAD_Y;

  for (const m of result.byMaterial) {
    for (const sheet of m.sheets) {
      const scale = scaleForSheet(sheet, sheetW, innerW);
      const sw = sheetW * scale;
      const x0 = PAD_X + Math.max(0, (innerW - sw) / 2);

      drawSheetTitle(
        ctx,
        x0,
        y,
        m.material,
        sheet,
        m.totalSheets,
        sheetW,
        sheetH,
        variant,
        maxWidth
      );
      y += SHEET_TITLE_BLOCK;
      const h = drawSheetContent(
        ctx,
        sheet,
        x0,
        y,
        scale,
        result.kerfMm,
        sheetW,
        sheetH,
        variant,
        maxWidth
      );
      y += h + GAP_BETWEEN_SHEETS_PX;
    }
  }
}

function drawSheetTitle(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y: number,
  material: string,
  sheet: PackedSheet,
  totalSheets: number,
  sheetWidthMm: number,
  sheetHeightMm: number,
  variant: "screen" | "print",
  maxWidthPx: number
): void {
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  const mat = material.toUpperCase();
  const ratio = (sheetWidthMm / sheetHeightMm).toFixed(2);
  const line1 = `${mat}  ·  Sheet ${sheet.sheetIndex} / ${totalSheets}`;
  const line2 = `${sheetWidthMm} × ${sheetHeightMm} mm  ·  ratio ${ratio}:1`;
  const titlePx =
    variant === "print"
      ? 12
      : maxWidthPx < 400
        ? 14
        : maxWidthPx < 560
          ? 13
          : 12;
  ctx.font = `600 ${titlePx}px system-ui, "Segoe UI", sans-serif`;
  ctx.fillStyle = variant === "print" ? "#0f172a" : "#1e293b";
  ctx.fillText(line1, x0, y);
  ctx.font = `500 ${Math.max(11, titlePx - 1)}px system-ui, sans-serif`;
  ctx.fillStyle = variant === "print" ? "#334155" : "#64748b";
  ctx.fillText(line2, x0, y + titlePx + 3);
}

function drawSheetContent(
  ctx: CanvasRenderingContext2D,
  sheet: PackedSheet,
  x0: number,
  y0: number,
  scale: number,
  kerfMm: number,
  sheetWidthMm: number,
  sheetHeightMm: number,
  variant: "screen" | "print",
  maxWidthPx: number
): number {
  const sw = sheetWidthMm * scale;
  const sh = sheetHeightMm * scale;
  const k = Math.max(0, kerfMm);

  const sheetBg = variant === "print" ? SHEET_BG_PRINT : SHEET_BG_SCREEN;
  ctx.fillStyle = sheetBg;
  ctx.fillRect(x0, y0, sw, sh);

  ctx.strokeStyle = variant === "print" ? "#0f172a" : "#1e293b";
  ctx.lineWidth = variant === "print" ? 1.5 : 2;
  ctx.strokeRect(x0, y0, sw, sh);

  const offFill = variant === "print" ? OFFCUT_FILL_PRINT : OFFCUT_FILL_SCREEN;
  for (const fr of sheet.freeRects) {
    const fx = x0 + fr.x * scale;
    const fy = y0 + fr.y * scale;
    const fw = fr.width * scale;
    const fh = fr.height * scale;
    ctx.fillStyle = offFill;
    ctx.strokeStyle =
      variant === "print" ? "rgba(71, 85, 105, 0.45)" : "rgba(100, 116, 139, 0.5)";
    ctx.lineWidth = 0.75;
    ctx.fillRect(fx, fy, fw, fh);
    ctx.strokeRect(fx, fy, fw, fh);
  }

  const kerfFill = variant === "print" ? KERF_FILL_PRINT : KERF_FILL_SCREEN;
  const kerfStroke = variant === "print" ? KERF_STROKE_PRINT : KERF_STROKE_SCREEN;
  const kPx = k * scale;
  const kerfVizPx =
    k > 0
      ? Math.max(KERF_VIS_MIN_PX, Math.min(KERF_VIS_MAX_PX, kPx || KERF_VIS_MIN_PX))
      : 0;

  for (const p of sheet.placed) {
    const px = x0 + p.x * scale;
    const py = y0 + p.y * scale;
    const pw = p.width * scale;
    const ph = p.height * scale;

    if (k > 0 && kerfVizPx > 0) {
      const ew = pw + kPx;
      const eh = ph + kPx;
      ctx.fillStyle = kerfFill;
      ctx.strokeStyle = kerfStroke;
      ctx.lineWidth = Math.max(1, kerfVizPx * 0.35);
      ctx.setLineDash(variant === "print" ? [4, 3] : [5, 4]);
      ctx.fillRect(px, py, ew, eh);
      ctx.strokeRect(px, py, ew, eh);
      ctx.setLineDash([]);
      ctx.strokeStyle =
        variant === "print" ? "rgba(15, 23, 42, 0.4)" : "rgba(51, 65, 85, 0.45)";
      ctx.lineWidth = Math.max(1, Math.min(1.5, kerfVizPx * 0.4));
      ctx.setLineDash([3, 2]);
      ctx.strokeRect(px, py, pw, ph);
      ctx.setLineDash([]);
    }

    const { fill, stroke } = workshopPartColor(p.partId);
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = variant === "print" ? 1.5 : 2;
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeRect(px, py, pw, ph);

    const fontPx = labelFontForBox(pw, ph, scale, variant, maxWidthPx);
    drawPartLabel(
      ctx,
      px,
      py,
      pw,
      ph,
      p.name,
      p.width,
      p.height,
      p.rotated,
      fontPx,
      variant
    );
  }

  return sh;
}

function labelFontForBox(
  pw: number,
  ph: number,
  scale: number,
  variant: "screen" | "print",
  maxWidthPx: number
): number {
  const smin = Math.min(pw, ph);
  const base =
    variant === "print"
      ? 11
      : maxWidthPx < 420
        ? 12
        : 11;
  if (smin >= 96) return Math.min(18, base + 5);
  if (smin >= 64) return Math.min(16, base + 3);
  if (smin >= 40) return Math.min(15, base + 2);
  if (smin >= 28) return Math.min(14, base + 1);
  if (smin >= MIN_PART_PX) return Math.max(11, base);
  return Math.max(9, Math.min(12, base + scale * 0.02));
}

function drawPartLabel(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  pw: number,
  ph: number,
  name: string,
  wMm: number,
  hMm: number,
  rotated: boolean,
  fontPx: number,
  variant: "screen" | "print"
): void {
  const nameLine = truncate(name, 36);
  const dimLine = `${Math.round(wMm)} × ${Math.round(hMm)} mm${rotated ? " ↻" : ""}`;
  const cx = px + pw / 2;
  const cy = py + ph / 2;

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const smin = Math.min(pw, ph);
  const showFull =
    smin >= 56 && pw >= 80 && ph >= fontPx * 2.4;
  const showCompact =
    !showFull && smin >= MIN_PART_PX && (pw >= 52 || ph >= 36);
  const dimsOnly = smin < MIN_PART_PX || (!showFull && !showCompact);

  if (dimsOnly) {
    const fs = Math.max(9, Math.min(fontPx, smin * 0.45));
    ctx.font = `700 ${fs}px system-ui, sans-serif`;
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle =
      variant === "print" ? "rgba(255,255,255,0.95)" : "rgba(255,255,255,0.9)";
    ctx.lineWidth = 2;
    const short = `${Math.round(wMm)}×${Math.round(hMm)}`;
    ctx.strokeText(short, cx, cy);
    ctx.fillText(short, cx, cy);
    return;
  }

  if (showCompact) {
    const fs = Math.max(10, Math.min(fontPx, smin * 0.38));
    ctx.font = `600 ${fs}px system-ui, sans-serif`;
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle =
      variant === "print" ? "rgba(255,255,255,0.93)" : "rgba(255,255,255,0.88)";
    ctx.lineWidth = 2.5;
    const line = `${truncate(name, 22)} · ${dimLine}`;
    ctx.strokeText(line, cx, cy);
    ctx.fillText(line, cx, cy);
    return;
  }

  const titleFs = Math.min(fontPx, smin * 0.22);
  const dimFs = Math.max(9, Math.min(fontPx - 1, smin * 0.18));
  ctx.font = `600 ${titleFs}px system-ui, sans-serif`;
  ctx.fillStyle = "#0f172a";
  ctx.strokeStyle =
    variant === "print" ? "rgba(255,255,255,0.96)" : "rgba(255,255,255,0.9)";
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.strokeText(nameLine, cx, cy - titleFs * 0.85);
  ctx.fillText(nameLine, cx, cy - titleFs * 0.85);

  ctx.font = `500 ${dimFs}px system-ui, sans-serif`;
  ctx.fillStyle = "#1e293b";
  ctx.strokeStyle =
    variant === "print" ? "rgba(255,255,255,0.92)" : "rgba(255,255,255,0.85)";
  ctx.strokeText(dimLine, cx, cy + titleFs * 0.9);
  ctx.fillText(dimLine, cx, cy + titleFs * 0.9);
}

function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  return `${s.slice(0, max - 1)}…`;
}
