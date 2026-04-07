import { describe, expect, it } from "vitest";
import type { PackedSheet } from "./types";
import {
  optimizeCutting,
  validatePackedLayout,
  partFitsSheetWithKerf,
  type PartInput,
} from "./packing";

const STOCK = { widthMm: 2440, heightMm: 1220 };

function assertLayoutValid(
  placed: PlacedPartLike[],
  sheet: { widthMm: number; heightMm: number },
  kerfMm: number
): void {
  const fakeSheet: PackedSheet = {
    sheetIndex: 1,
    material: "MDF",
    placed: placed as PackedSheet["placed"],
    freeRects: [],
    usedArea: 0,
    wastePercent: 0,
  };
  expect(() => validatePackedLayout([fakeSheet], sheet, kerfMm)).not.toThrow();
}

type PlacedPartLike = PackedSheet["placed"][number];

describe("partFitsSheetWithKerf", () => {
  it("matches usable inset (one kerf strip per edge, not double-counted in footprint check)", () => {
    const k = 3;
    const W = 100;
    const H = 100;
    const sheet = { widthMm: W, heightMm: H };
    const u = W - 2 * k;
    expect(u).toBe(94);
    // Fits: nominal + k must fit in u×u (94×94 usable)
    expect(partFitsSheetWithKerf(90, 90, k, sheet)).toBe(true);
    expect(partFitsSheetWithKerf(91, 91, k, sheet)).toBe(true);
    expect(partFitsSheetWithKerf(92, 92, k, sheet)).toBe(false);
  });
});

describe("optimizeCutting + validatePackedLayout", () => {
  it("packs many small parts without overlap (kerf 3 mm)", () => {
    const parts: PartInput[] = [];
    for (let i = 0; i < 48; i++) {
      parts.push({
        id: `p${i}`,
        name: `P${i}`,
        widthMm: 200,
        heightMm: 150,
        quantity: 1,
        material: "MDF",
      });
    }
    const r = optimizeCutting(parts, 3, STOCK);
    expect(r.oversizeParts.length).toBe(0);
    for (const m of r.byMaterial) {
      for (const sh of m.sheets) {
        assertLayoutValid(sh.placed, STOCK, 3);
      }
    }
  });

  it("keeps nominal gap >= kerf between two parts placed in a row", () => {
    const k = 3;
    const sheet = { widthMm: 500, heightMm: 400 };
    const parts: PartInput[] = [
      {
        id: "a",
        name: "A",
        widthMm: 100,
        heightMm: 100,
        quantity: 1,
        material: "MDF",
      },
      {
        id: "b",
        name: "B",
        widthMm: 100,
        heightMm: 100,
        quantity: 1,
        material: "MDF",
      },
    ];
    const r = optimizeCutting(parts, k, sheet);
    expect(r.oversizeParts.length).toBe(0);
    const placed = r.byMaterial[0]?.sheets[0]?.placed ?? [];
    expect(placed.length).toBe(2);
    assertLayoutValid(placed, sheet, k);

    const [p0, p1] = [...placed].sort((a, b) => a.x - b.x || a.y - b.y);
    const sameRow = Math.abs(p0.y - p1.y) < 0.01;
    const sameCol = Math.abs(p0.x - p1.x) < 0.01;
    expect(sameRow || sameCol).toBe(true);
    if (sameRow) {
      const left = p0.x <= p1.x ? p0 : p1;
      const right = p0.x <= p1.x ? p1 : p0;
      const gap = right.x - (left.x + left.width);
      expect(gap + 1e-6).toBeGreaterThanOrEqual(k);
    } else {
      const top = p0.y <= p1.y ? p0 : p1;
      const bottom = p0.y <= p1.y ? p1 : p0;
      const gap = bottom.y - (top.y + top.height);
      expect(gap + 1e-6).toBeGreaterThanOrEqual(k);
    }
  });

  it("allows touching nominals when kerf is 0", () => {
    const sheet = { widthMm: 300, heightMm: 200 };
    const parts: PartInput[] = [
      {
        id: "a",
        name: "A",
        widthMm: 100,
        heightMm: 100,
        quantity: 1,
        material: "plywood",
      },
      {
        id: "b",
        name: "B",
        widthMm: 100,
        heightMm: 100,
        quantity: 1,
        material: "plywood",
      },
    ];
    const r = optimizeCutting(parts, 0, sheet);
    expect(r.oversizeParts.length).toBe(0);
    const placed = r.byMaterial[0]?.sheets[0]?.placed ?? [];
    assertLayoutValid(placed, sheet, 0);
  });
});
