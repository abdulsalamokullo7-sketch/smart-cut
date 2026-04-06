import {
  forwardRef,
  useEffect,
  useRef,
  type MutableRefObject,
  type Ref,
} from "react";
import {
  SHEET_HEIGHT_MM,
  SHEET_WIDTH_MM,
  type OptimizationResult,
  type PackedSheet,
} from "@/engine/types";
import { colorForPartId } from "@/export/partColors";

const GAP_PX = 24;
const PAD_PX = 12;
const HEADER_PX = 28;

function drawSheet(
  ctx: CanvasRenderingContext2D,
  sheet: PackedSheet,
  x0: number,
  y0: number,
  scale: number
): number {
  const sw = SHEET_WIDTH_MM * scale;
  const sh = SHEET_HEIGHT_MM * scale;

  ctx.fillStyle = "#f8fafc";
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 2;
  ctx.fillRect(x0, y0, sw, sh);
  ctx.strokeRect(x0, y0, sw, sh);

  for (const fr of sheet.freeRects) {
    ctx.fillStyle = "rgba(148, 163, 184, 0.35)";
    ctx.strokeStyle = "rgba(100, 116, 139, 0.6)";
    ctx.lineWidth = 1;
    ctx.fillRect(
      x0 + fr.x * scale,
      y0 + fr.y * scale,
      fr.width * scale,
      fr.height * scale
    );
    ctx.strokeRect(
      x0 + fr.x * scale,
      y0 + fr.y * scale,
      fr.width * scale,
      fr.height * scale
    );
  }

  const fontPx = Math.max(9, Math.min(14, 11 * (scale * 0.35)));
  for (const p of sheet.placed) {
    const { fill, stroke } = colorForPartId(p.partId);
    const px = x0 + p.x * scale;
    const py = y0 + p.y * scale;
    const pw = p.width * scale;
    const ph = p.height * scale;

    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeRect(px, py, pw, ph);

    ctx.fillStyle = "#0f172a";
    ctx.font = `500 ${fontPx}px system-ui`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const label = `${p.name}`;
    const sub = `${Math.round(p.width)}×${Math.round(p.height)}${p.rotated ? " ↻" : ""}`;
    const cx = px + pw / 2;
    const cy = py + ph / 2;
    if (ph > fontPx * 3 && pw > 40) {
      ctx.fillText(truncate(label, 18), cx, cy - fontPx * 0.6);
      ctx.fillStyle = "#334155";
      ctx.font = `400 ${fontPx - 1}px system-ui`;
      ctx.fillText(sub, cx, cy + fontPx * 0.7);
    } else {
      ctx.fillText(truncate(label, 12), cx, cy);
    }
  }

  return sh;
}

function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  return `${s.slice(0, max - 1)}…`;
}

export interface CuttingLayoutCanvasProps {
  result: OptimizationResult;
  maxWidth: number;
  className?: string;
}

/** Renders all packed sheets stacked vertically; optimized for 50–200 parts (single draw pass per resize). */
function assignRef<T>(ref: Ref<T> | null | undefined, value: T | null): void {
  if (typeof ref === "function") ref(value);
  else if (ref && "current" in ref)
    (ref as MutableRefObject<T | null>).current = value;
}

export const CuttingLayoutCanvas = forwardRef<
  HTMLCanvasElement,
  CuttingLayoutCanvasProps
>(function CuttingLayoutCanvas({ result, maxWidth, className }, forwardedRef) {
  const innerRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = innerRef.current;
    if (!canvas || maxWidth < 80) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const innerW = Math.max(80, maxWidth - PAD_PX * 2);
    const scale = innerW / SHEET_WIDTH_MM;

    let totalH = PAD_PX;
    for (const m of result.byMaterial) {
      for (const s of m.sheets) {
        totalH += HEADER_PX + SHEET_HEIGHT_MM * scale + GAP_PX;
      }
    }
    totalH += PAD_PX;

    const cssW = maxWidth;
    const cssH = Math.ceil(totalH);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    let y = PAD_PX;
    const x0 = PAD_PX;

    for (const m of result.byMaterial) {
      for (const sheet of m.sheets) {
        ctx.fillStyle = "#64748b";
        ctx.font = "600 13px system-ui";
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.fillText(
          `${m.material.toUpperCase()} · sheet ${sheet.sheetIndex} of ${m.totalSheets}`,
          x0,
          y
        );
        y += HEADER_PX;
        const h = drawSheet(ctx, sheet, x0, y, scale);
        y += h + GAP_PX;
      }
    }
  }, [result, maxWidth]);

  return (
    <canvas
      ref={(el) => {
        innerRef.current = el;
        assignRef(forwardedRef, el);
      }}
      className={className}
      style={{ maxWidth: "100%", height: "auto", display: "block" }}
    />
  );
});
