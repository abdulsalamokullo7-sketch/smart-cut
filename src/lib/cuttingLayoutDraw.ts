/**
 * Shared canvas drawing for cutting layouts (screen + high-res PDF export).
 * Sheet aspect ratio is preserved via uniform scale from sheet width (mm).
 */
import type { OptimizationResult, PackedSheet } from "@/engine/types";
import { workshopPartColor } from "@/export/partColors";

const PAD_PX = 16;
const GAP_BETWEEN_SHEETS_PX = 28;
const SHEET_TITLE_PX = 26;
const KERF_FILL_SCREEN = "rgba(254, 243, 199, 0.92)";
const KERF_STROKE_SCREEN = "rgba(217, 119, 6, 0.55)";
const KERF_FILL_PRINT = "rgba(255, 251, 235, 0.98)";
const KERF_STROKE_PRINT = "rgba(180, 83, 9, 0.45)";
const OFFCUT_FILL_SCREEN = "rgba(226, 232, 240, 0.65)";
const OFFCUT_FILL_PRINT = "rgba(241, 245, 249, 0.95)";
const SHEET_BG_SCREEN = "#ffffff";
const SHEET_BG_PRINT = "#ffffff";
const PAGE_BG_SCREEN = "#f1f5f9";
const PAGE_BG_PRINT = "#ffffff";

export interface CuttingLayoutDrawOptions {
  result: OptimizationResult;
  /** CSS pixels — controls responsive width */
  maxWidth: number;
  zoom?: number;
  variant?: "screen" | "print";
  dpr?: number;
}

export function cuttingLayoutCssSize(options: CuttingLayoutDrawOptions): {
  cssW: number;
  cssH: number;
} {
  const { result, maxWidth, zoom = 1 } = options;
  const sheetW = result.sheetWidthMm;
  const sheetH = result.sheetHeightMm;
  const innerW = Math.max(80, maxWidth - PAD_PX * 2) * zoom;
  const scale = innerW / sheetW;
  let totalH = PAD_PX;
  for (const m of result.byMaterial) {
    totalH +=
      m.sheets.length * (SHEET_TITLE_PX + sheetH * scale + GAP_BETWEEN_SHEETS_PX);
  }
  totalH += PAD_PX;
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
  const innerW = Math.max(80, maxWidth - PAD_PX * 2) * zoom;
  const scale = innerW / sheetW;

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

  let y = PAD_PX;
  const x0 = PAD_PX;

  for (const m of result.byMaterial) {
    for (const sheet of m.sheets) {
      drawSheetTitle(
        ctx,
        x0,
        y,
        m.material,
        sheet,
        m.totalSheets,
        sheetW,
        sheetH,
        variant
      );
      y += SHEET_TITLE_PX;
      const h = drawSheetContent(
        ctx,
        sheet,
        x0,
        y,
        scale,
        result.kerfMm,
        sheetW,
        sheetH,
        variant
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
  variant: "screen" | "print"
): void {
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  const title =
    `${material.toUpperCase()} · Sheet ${sheet.sheetIndex} of ${totalSheets} · ` +
    `${sheetWidthMm} × ${sheetHeightMm} mm`;
  ctx.font =
    variant === "print"
      ? "600 13px system-ui, Segoe UI, sans-serif"
      : "600 13px system-ui, sans-serif";
  ctx.fillStyle = variant === "print" ? "#0f172a" : "#334155";
  ctx.fillText(title, x0, y);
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
  variant: "screen" | "print"
): number {
  const sw = sheetWidthMm * scale;
  const sh = sheetHeightMm * scale;
  const k = Math.max(0, kerfMm);

  const sheetBg = variant === "print" ? SHEET_BG_PRINT : SHEET_BG_SCREEN;
  ctx.fillStyle = sheetBg;
  ctx.fillRect(x0, y0, sw, sh);

  ctx.strokeStyle = variant === "print" ? "#0f172a" : "#1e293b";
  ctx.lineWidth = variant === "print" ? 1.25 : 1.5;
  ctx.strokeRect(x0, y0, sw, sh);

  const offFill = variant === "print" ? OFFCUT_FILL_PRINT : OFFCUT_FILL_SCREEN;
  for (const fr of sheet.freeRects) {
    const fx = x0 + fr.x * scale;
    const fy = y0 + fr.y * scale;
    const fw = fr.width * scale;
    const fh = fr.height * scale;
    ctx.fillStyle = offFill;
    ctx.strokeStyle =
      variant === "print" ? "rgba(71, 85, 105, 0.5)" : "rgba(100, 116, 139, 0.55)";
    ctx.lineWidth = 0.75;
    ctx.fillRect(fx, fy, fw, fh);
    ctx.strokeRect(fx, fy, fw, fh);
  }

  const fontPx = Math.max(
    10,
    Math.min(16, 11 * Math.max(0.2, scale * 0.38) * (variant === "print" ? 1.05 : 1))
  );

  const kerfFill = variant === "print" ? KERF_FILL_PRINT : KERF_FILL_SCREEN;
  const kerfStroke = variant === "print" ? KERF_STROKE_PRINT : KERF_STROKE_SCREEN;

  for (const p of sheet.placed) {
    const px = x0 + p.x * scale;
    const py = y0 + p.y * scale;
    const pw = p.width * scale;
    const ph = p.height * scale;

    if (k > 0) {
      const ew = pw + k * scale;
      const eh = ph + k * scale;
      ctx.fillStyle = kerfFill;
      ctx.strokeStyle = kerfStroke;
      ctx.lineWidth = Math.max(0.4, 0.35 * (scale * 0.12));
      ctx.setLineDash(variant === "print" ? [3, 2] : [4, 3]);
      ctx.fillRect(px, py, ew, eh);
      ctx.strokeRect(px, py, ew, eh);
      ctx.setLineDash([]);
      ctx.strokeStyle =
        variant === "print" ? "rgba(15, 23, 42, 0.35)" : "rgba(51, 65, 85, 0.4)";
      ctx.lineWidth = 0.6;
      ctx.setLineDash([2, 2]);
      ctx.strokeRect(px, py, pw, ph);
      ctx.setLineDash([]);
    }

    const { fill, stroke } = workshopPartColor(p.partId);
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = variant === "print" ? 1 : 1.25;
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeRect(px, py, pw, ph);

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
  const nameLine = truncate(name, 32);
  const dimLine = `${Math.round(wMm)} × ${Math.round(hMm)} mm${rotated ? " ↻" : ""}`;
  const cx = px + pw / 2;
  const cy = py + ph / 2;

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const tiny = pw < 44 || ph < 20;
  const compact = tiny || pw < 72 || ph < fontPx * 2.2;

  if (tiny) {
    ctx.font = `600 ${Math.max(7, fontPx - 3)}px system-ui, sans-serif`;
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = variant === "print" ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.88)";
    ctx.lineWidth = 2;
    const short = `${Math.round(wMm)}×${Math.round(hMm)}`;
    ctx.strokeText(short, cx, cy);
    ctx.fillText(short, cx, cy);
    return;
  }

  if (compact) {
    ctx.font = `600 ${Math.max(9, fontPx - 1)}px system-ui, sans-serif`;
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = variant === "print" ? "rgba(255,255,255,0.92)" : "rgba(255,255,255,0.85)";
    ctx.lineWidth = 2.5;
    const line = `${truncate(name, 18)} · ${dimLine}`;
    ctx.strokeText(line, cx, cy);
    ctx.fillText(line, cx, cy);
    return;
  }

  ctx.font = `600 ${fontPx}px system-ui, sans-serif`;
  ctx.fillStyle = "#0f172a";
  ctx.strokeStyle = variant === "print" ? "rgba(255,255,255,0.95)" : "rgba(255,255,255,0.88)";
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.strokeText(nameLine, cx, cy - fontPx * 0.75);
  ctx.fillText(nameLine, cx, cy - fontPx * 0.75);

  ctx.font = `500 ${Math.max(9, fontPx - 1)}px system-ui, sans-serif`;
  ctx.fillStyle = "#1e293b";
  ctx.strokeStyle = variant === "print" ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.82)";
  ctx.strokeText(dimLine, cx, cy + fontPx * 0.85);
  ctx.fillText(dimLine, cx, cy + fontPx * 0.85);
}

function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  return `${s.slice(0, max - 1)}…`;
}
