import { jsPDF } from "jspdf";
import type { OptimizationResult } from "@/engine/types";
import { renderCuttingLayoutToCanvas } from "@/lib/cuttingLayoutDraw";

export interface LayoutPdfOptions {
  costPerSheet?: number;
  totalProjectCost?: number;
}

export function downloadLayoutPdf(
  projectName: string,
  result: OptimizationResult,
  options?: LayoutPdfOptions
): void {
  const canvas = document.createElement("canvas");
  renderCuttingLayoutToCanvas(canvas, {
    result,
    maxWidth: 1180,
    zoom: 1,
    variant: "print",
    dpr: 2,
  });

  if (canvas.width < 2 || canvas.height < 2) {
    console.warn("SmartCut: layout canvas empty for PDF");
    return;
  }

  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 12;
  let y = margin;

  pdf.setFillColor(255, 255, 255);
  pdf.rect(0, 0, pageW, pageH, "F");

  pdf.setFontSize(15);
  pdf.setTextColor(21, 128, 61);
  pdf.text("SmartCut — Cutting layout", margin, y);
  y += 7;
  pdf.setFontSize(10);
  pdf.setTextColor(35, 35, 35);
  pdf.text(`Project: ${projectName}`, margin, y);
  y += 5;

  const statsLine =
    `Sheet ${result.sheetWidthMm}×${result.sheetHeightMm} mm · Kerf ${result.kerfMm} mm · ` +
    `Sheets ${result.totalSheets} · Waste ${result.totalWastePercent.toFixed(1)}% · ` +
    `Efficiency ${result.overallEfficiencyPercent.toFixed(1)}%`;
  pdf.text(statsLine, margin, y);
  y += 5;

  if (
    options?.costPerSheet != null &&
    options.costPerSheet > 0 &&
    options.totalProjectCost != null
  ) {
    pdf.text(
      `Cost: ${options.costPerSheet.toFixed(2)} per sheet · Total ${options.totalProjectCost.toFixed(2)}`,
      margin,
      y
    );
    y += 5;
  }

  y += 4;

  const imgData = canvas.toDataURL("image/png", 1.0);
  let imgW = pageW - margin * 2;
  let imgH = (canvas.height / canvas.width) * imgW;
  const maxImgH = pageH - y - margin;
  if (imgH > maxImgH && maxImgH > 24) {
    const s = maxImgH / imgH;
    imgH = maxImgH;
    imgW *= s;
  }
  pdf.addImage(imgData, "PNG", margin, y, imgW, imgH);

  pdf.save(`smartcut-layout-${sanitize(projectName)}.pdf`);
}

export interface SummaryExportOptions {
  costPerSheet?: number;
  totalProjectCost?: number;
}

export function downloadSummaryTxt(
  projectName: string,
  result: OptimizationResult,
  options?: SummaryExportOptions
): void {
  const lines: string[] = [
    "SmartCut — Summary report",
    `Project: ${projectName}`,
    `Generated: ${new Date().toISOString()}`,
    "",
    `Sheet size: ${result.sheetWidthMm} × ${result.sheetHeightMm} mm`,
    `Kerf (cut thickness): ${result.kerfMm} mm`,
    `Total sheets: ${result.totalSheets}`,
    `Total pieces (part count): ${result.totalPieceCount}`,
    `Total material area (nominal): ${(result.totalMaterialAreaMm2 / 1_000_000).toFixed(3)} m²`,
    `Total waste: ${result.totalWastePercent.toFixed(2)}%`,
    `Overall efficiency: ${result.overallEfficiencyPercent.toFixed(2)}%`,
    "",
  ];
  if (
    options?.costPerSheet != null &&
    options.costPerSheet > 0 &&
    options.totalProjectCost != null
  ) {
    lines.push(`Cost per sheet: ${options.costPerSheet.toFixed(2)}`);
    lines.push(`Estimated project cost: ${options.totalProjectCost.toFixed(2)}`);
    lines.push("");
  }
  lines.push("Per material:");
  for (const m of result.byMaterial) {
    lines.push(
      `  ${m.material}: ${m.totalSheets} sheet(s), waste ${m.wastePercent.toFixed(2)}%`
    );
  }
  if (result.oversizeParts.length > 0) {
    lines.push("", "Oversize pieces (not placed):");
    for (const o of result.oversizeParts) {
      lines.push(
        `  ${o.name}: ${Math.round(o.widthMm)}×${Math.round(o.heightMm)} mm (${o.material})`
      );
    }
  }
  const blob = new Blob([lines.join("\n")], {
    type: "text/plain;charset=utf-8",
  });
  triggerDownload(blob, `smartcut-summary-${sanitize(projectName)}.txt`);
}

function sanitize(name: string): string {
  return name.replace(/[^\w-]+/g, "-").slice(0, 48) || "project";
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
