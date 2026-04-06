import { jsPDF } from "jspdf";
import {
  SHEET_HEIGHT_MM,
  SHEET_WIDTH_MM,
  type OptimizationResult,
} from "@/engine/types";

export function downloadLayoutPdf(
  canvas: HTMLCanvasElement,
  projectName: string,
  result: OptimizationResult
): void {
  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pageW = pdf.internal.pageSize.getWidth();
  const margin = 12;
  let y = margin;

  pdf.setFontSize(16);
  pdf.setTextColor(21, 128, 61);
  pdf.text("SMARTCUT – Cutting layout", margin, y);
  y += 8;
  pdf.setFontSize(11);
  pdf.setTextColor(40, 40, 40);
  pdf.text(`Project: ${projectName}`, margin, y);
  y += 6;
  pdf.text(
    `Sheets: ${result.totalSheets} | Waste: ${result.totalWastePercent.toFixed(1)}% | Efficiency: ${result.overallEfficiencyPercent.toFixed(1)}%`,
    margin,
    y
  );
  y += 10;

  const imgData = canvas.toDataURL("image/png");
  const pageH = pdf.internal.pageSize.getHeight();
  let imgW = pageW - margin * 2;
  let imgH = (canvas.height / canvas.width) * imgW;
  const maxImgH = pageH - y - margin;
  if (imgH > maxImgH && maxImgH > 20) {
    const s = maxImgH / imgH;
    imgH = maxImgH;
    imgW *= s;
  }
  pdf.addImage(imgData, "PNG", margin, y, imgW, imgH);

  pdf.save(`smartcut-layout-${sanitize(projectName)}.pdf`);
}

export function downloadSummaryTxt(
  projectName: string,
  result: OptimizationResult
): void {
  const lines: string[] = [
    "SMARTCUT – Summary report",
    `Project: ${projectName}`,
    `Generated: ${new Date().toISOString()}`,
    "",
    `Standard sheet: ${SHEET_WIDTH_MM} × ${SHEET_HEIGHT_MM} mm`,
    `Total sheets: ${result.totalSheets}`,
    `Total waste: ${result.totalWastePercent.toFixed(2)}%`,
    `Overall efficiency: ${result.overallEfficiencyPercent.toFixed(2)}%`,
    "",
    "Per material:",
  ];
  for (const m of result.byMaterial) {
    lines.push(
      `  ${m.material}: ${m.totalSheets} sheet(s), waste ${m.wastePercent.toFixed(2)}%`
    );
  }
  if (result.oversizeParts.length > 0) {
    lines.push("", "Oversize pieces (not placed on a standard sheet):");
    for (const o of result.oversizeParts) {
      lines.push(
        `  ${o.name}: ${Math.round(o.widthMm)}×${Math.round(o.heightMm)} mm (${o.material})`
      );
    }
  }
  const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
  triggerDownload(blob, `smartcut-summary-${sanitize(projectName)}.txt`);
}

function sanitize(name: string): string {
  return name.replace(/[^\w\-]+/g, "-").slice(0, 48) || "project";
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
