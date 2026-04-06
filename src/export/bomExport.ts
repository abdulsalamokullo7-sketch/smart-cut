import type { ProjectPartRow } from "@/lib/db";
import { materialLabel } from "@/store/useProjectStore";

export function downloadBomCsv(
  projectName: string,
  parts: ProjectPartRow[]
): void {
  const header = [
    "Part name",
    "Width (mm)",
    "Height (mm)",
    "Qty",
    "Material",
    "Area each (m²)",
    "Total area (m²)",
  ];
  const rows = [header.join(",")];
  for (const p of parts) {
    const w = p.widthMm;
    const h = p.heightMm;
    const q = Math.max(0, p.quantity);
    const eachM2 = (w * h) / 1_000_000;
    const totalM2 = eachM2 * q;
    rows.push(
      [
        csvEscape(p.name),
        String(w),
        String(h),
        String(q),
        csvEscape(materialLabel(p.material)),
        eachM2.toFixed(4),
        totalM2.toFixed(4),
      ].join(",")
    );
  }
  const blob = new Blob([rows.join("\n")], {
    type: "text/csv;charset=utf-8",
  });
  const safe = projectName.replace(/[^\w\-]+/g, "-").slice(0, 48) || "project";
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `smartcut-bom-${safe}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function csvEscape(s: string): string {
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}
