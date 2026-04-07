import { useMemo } from "react";

function fmtMm(n) {
  const v = Math.round(Number(n) || 0);
  return `${v}mm`;
}

function partLabel(p) {
  return `${p.name}\n${fmtMm(p.widthMm)} × ${fmtMm(p.heightMm)}`;
}

function expandPieces(parts) {
  const out = [];
  for (const p of parts || []) {
    const q = Math.max(1, Math.floor(Number(p.quantity) || 1));
    for (let i = 0; i < q; i++) out.push(p);
  }
  return out;
}

function isLegLike(p, tabletop) {
  const w = Math.max(1, Number(p.widthMm) || 0);
  const h = Math.max(1, Number(p.heightMm) || 0);
  const maxDim = Math.max(w, h);
  const minDim = Math.min(w, h);
  const ratio = maxDim / minDim;
  if (!Number.isFinite(ratio)) return false;

  // Simple heuristic: long + narrow, and not close to tabletop size.
  const longNarrow = ratio >= 4 && maxDim >= 250 && minDim <= 160;
  if (!longNarrow) return false;
  if (!tabletop) return true;

  const ttMax = Math.max(tabletop.widthMm, tabletop.heightMm);
  return maxDim <= ttMax * 0.95;
}

function pickTabletop(pieces) {
  let best = null;
  let bestArea = -1;
  for (const p of pieces) {
    const area = (Number(p.widthMm) || 0) * (Number(p.heightMm) || 0);
    if (area > bestArea) {
      bestArea = area;
      best = p;
    }
  }
  return best;
}

function packInRows(items, maxRowWidth) {
  const rows = [];
  let row = [];
  let x = 0;
  let rowH = 0;
  for (const it of items) {
    const w = Math.max(1, it.w);
    const h = Math.max(1, it.h);
    if (row.length > 0 && x + w > maxRowWidth) {
      rows.push({ items: row, rowH });
      row = [];
      x = 0;
      rowH = 0;
    }
    row.push({ ...it, x });
    x += w;
    rowH = Math.max(rowH, h);
  }
  if (row.length) rows.push({ items: row, rowH });
  return rows;
}

function SvgCard({ title, children, subtitle }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <div className="px-4 py-3 border-b border-slate-200">
        <div className="text-sm font-bold text-slate-900">{title}</div>
        {subtitle ? (
          <div className="text-xs text-slate-500 mt-0.5">{subtitle}</div>
        ) : null}
      </div>
      <div className="p-3 sm:p-4">{children}</div>
    </section>
  );
}

export function FurniturePreview({ parts }) {
  const model = useMemo(() => {
    const pieces = expandPieces(parts).filter(
      (p) =>
        p &&
        (Number(p.widthMm) || 0) > 0 &&
        (Number(p.heightMm) || 0) > 0 &&
        String(p.name || "").trim()
    );

    const tabletop = pickTabletop(pieces);
    const sortedByArea = [...pieces].sort((a, b) => {
      const aa = (a.widthMm || 0) * (a.heightMm || 0);
      const bb = (b.widthMm || 0) * (b.heightMm || 0);
      return bb - aa;
    });

    const topSurfaces = tabletop
      ? sortedByArea.filter((p) => {
          const area = (p.widthMm || 0) * (p.heightMm || 0);
          const ttArea = (tabletop.widthMm || 0) * (tabletop.heightMm || 0);
          return area >= ttArea * 0.35;
        })
      : sortedByArea.slice(0, 6);

    const legs = pieces.filter((p) => isLegLike(p, tabletop));
    return { pieces, tabletop, topSurfaces, legs };
  }, [parts]);

  const hasParts = model.pieces.length > 0;

  return (
    <div className="space-y-4">
      {!hasParts ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-slate-600">
          Add at least one part to preview furniture.
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <TopViewCard model={model} />
        <FrontViewCard model={model} />
      </div>
    </div>
  );
}

function TopViewCard({ model }) {
  const tt = model.tabletop;
  const items = model.topSurfaces.length ? model.topSurfaces : model.pieces.slice(0, 6);

  // ViewBox coords in "mm-ish" units, but we control scaling via viewBox.
  const PAD = 40;
  const W = 900;
  const H = 520;
  const innerW = W - PAD * 2;
  const innerH = H - PAD * 2;

  // Use tabletop width as the row width target; fallback to max width across items.
  const targetMmW = Math.max(
    1,
    tt ? Math.max(tt.widthMm, tt.heightMm) : Math.max(...items.map((p) => p.widthMm || 1))
  );

  // Build rectangles in their "natural" orientation for a top-down cue.
  const rectsRaw = items.map((p) => ({
    key: `${p.id ?? p.name}-${p.widthMm}x${p.heightMm}`,
    w: Math.max(1, p.widthMm || 1),
    h: Math.max(1, p.heightMm || 1),
    label: partLabel(p),
    isTabletop: tt ? p === tt : false,
  }));

  const rows = packInRows(rectsRaw, targetMmW);
  const contentMmW = Math.max(
    1,
    ...rows.map((r) => (r.items.length ? r.items[r.items.length - 1].x + r.items[r.items.length - 1].w : 1))
  );
  const contentMmH = rows.reduce((sum, r) => sum + r.rowH, 0) || 1;

  const scale = Math.min(innerW / contentMmW, innerH / contentMmH);
  const startX = PAD + (innerW - contentMmW * scale) / 2;
  const startY = PAD + (innerH - contentMmH * scale) / 2;

  let y = startY;

  return (
    <SvgCard
      title="Top View"
      subtitle={tt ? `Largest surface assumed: ${tt.name} (${fmtMm(tt.widthMm)} × ${fmtMm(tt.heightMm)})` : undefined}
    >
      <div className="w-full">
        <svg
          className="w-full h-auto"
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label="Furniture preview top view"
        >
          <rect x="0" y="0" width={W} height={H} fill="#ffffff" />
          <rect
            x={PAD}
            y={PAD}
            width={innerW}
            height={innerH}
            fill="#ffffff"
            stroke="#e2e8f0"
            strokeWidth="2"
          />

          {rows.map((row, i) => {
            const rowY = y;
            y += row.rowH * scale;
            return row.items.map((r) => {
              const rx = startX + r.x * scale;
              const ry = rowY;
              const rw = Math.max(10, r.w * scale);
              const rh = Math.max(10, r.h * scale);
              const font = Math.max(10, Math.min(18, Math.min(rw, rh) / 6));
              return (
                <g key={`${r.key}-${i}-${r.x}`}>
                  <rect
                    x={rx}
                    y={ry}
                    width={rw}
                    height={rh}
                    rx="8"
                    fill={r.isTabletop ? "#eef2ff" : "#f8fafc"}
                    stroke={r.isTabletop ? "#6366f1" : "#94a3b8"}
                    strokeWidth={r.isTabletop ? "3" : "2"}
                  />
                  {rw >= 110 && rh >= 52 ? (
                    <text
                      x={rx + rw / 2}
                      y={ry + rh / 2}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize={font}
                      fill="#0f172a"
                      style={{ whiteSpace: "pre" }}
                    >
                      {r.label}
                    </text>
                  ) : (
                    <text
                      x={rx + 8}
                      y={ry + Math.min(rh - 8, 18)}
                      fontSize={Math.max(10, font - 2)}
                      fill="#0f172a"
                    >
                      {`${fmtMm(Math.max(1, r.w))}×${fmtMm(Math.max(1, r.h))}`}
                    </text>
                  )}
                </g>
              );
            });
          })}
        </svg>
      </div>
    </SvgCard>
  );
}

function FrontViewCard({ model }) {
  const tt = model.tabletop;
  const legs = model.legs;
  const pieces = model.pieces;

  const PAD = 40;
  const W = 900;
  const H = 520;
  const innerW = W - PAD * 2;
  const innerH = H - PAD * 2;

  // Build a cartoon silhouette: tabletop + legs, or stacked parts.
  const tabletopW = tt ? Math.max(1, tt.widthMm || 1) : Math.max(...pieces.map((p) => p.widthMm || 1), 1);
  const tabletopT = tt ? Math.max(18, Math.min(80, (Math.min(tt.widthMm, tt.heightMm) || 60) * 0.08)) : 48;

  const legCount = Math.min(4, Math.max(0, legs.length));
  const leg = legs[0];
  const legW = leg ? Math.max(18, Math.min(70, Math.min(leg.widthMm, leg.heightMm) || 40)) : 40;
  const legH = leg ? Math.max(80, Math.max(leg.widthMm, leg.heightMm) || 240) : 240;

  const contentW = tabletopW;
  const contentH = legCount >= 2 ? tabletopT + legH : tabletopT + Math.max(120, tabletopT * 2.5);

  const scale = Math.min(innerW / contentW, innerH / contentH);
  const startX = PAD + (innerW - contentW * scale) / 2;
  const startY = PAD + (innerH - contentH * scale) / 2;

  const ttX = startX;
  const ttY = startY;
  const ttPxW = contentW * scale;
  const ttPxH = tabletopT * scale;

  const legsY = ttY + ttPxH;
  const legPxW = legW * scale;
  const legPxH = (legCount >= 2 ? legH : Math.max(140, legH * 0.55)) * scale;

  const positions =
    legCount >= 2
      ? [
          0.06,
          legCount >= 3 ? 0.44 : 1 - 0.06 - legPxW / ttPxW,
          legCount >= 4 ? 0.56 : null,
          1 - 0.06 - legPxW / ttPxW,
        ].filter((x) => x != null)
      : [];

  const stacked = legCount < 2;
  const stackItems = stacked
    ? [...pieces]
        .sort((a, b) => (b.heightMm || 0) - (a.heightMm || 0))
        .slice(0, 5)
        .map((p) => ({
          label: partLabel(p),
          w: Math.max(1, p.widthMm || 1),
          h: Math.max(1, p.heightMm || 1),
          key: p.id ?? p.name,
        }))
    : [];

  const stackMmW = stacked ? Math.max(1, ...stackItems.map((s) => s.w)) : 1;
  const stackMmH = stacked ? stackItems.reduce((sum, s) => sum + s.h, 0) : 1;
  const stackScale = stacked ? Math.min(innerW / stackMmW, innerH / stackMmH) : 1;
  const stackX = stacked ? PAD + (innerW - stackMmW * stackScale) / 2 : 0;
  let stackY = stacked ? PAD + (innerH - stackMmH * stackScale) / 2 : 0;

  return (
    <SvgCard
      title="Front View"
      subtitle={
        legCount >= 2
          ? `Detected ${legs.length} leg/support-like part(s); showing a simplified frame`
          : "No clear legs/supports detected; showing parts stacked"
      }
    >
      <div className="w-full">
        <svg
          className="w-full h-auto"
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label="Furniture preview front view"
        >
          <rect x="0" y="0" width={W} height={H} fill="#ffffff" />
          <rect
            x={PAD}
            y={PAD}
            width={innerW}
            height={innerH}
            fill="#ffffff"
            stroke="#e2e8f0"
            strokeWidth="2"
          />

          {stacked ? (
            <g>
              {stackItems.map((s, idx) => {
                const rw = Math.max(16, s.w * stackScale);
                const rh = Math.max(14, s.h * stackScale);
                const rx = stackX + (stackMmW * stackScale - rw) / 2;
                const ry = stackY;
                stackY += rh;
                const font = Math.max(10, Math.min(18, Math.min(rw, rh) / 6));
                return (
                  <g key={`${s.key}-${idx}`}>
                    <rect
                      x={rx}
                      y={ry}
                      width={rw}
                      height={rh}
                      rx="8"
                      fill="#f8fafc"
                      stroke="#94a3b8"
                      strokeWidth="2"
                    />
                    {rw >= 120 && rh >= 52 ? (
                      <text
                        x={rx + rw / 2}
                        y={ry + rh / 2}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fontSize={font}
                        fill="#0f172a"
                        style={{ whiteSpace: "pre" }}
                      >
                        {s.label}
                      </text>
                    ) : (
                      <text
                        x={rx + 8}
                        y={ry + Math.min(rh - 8, 18)}
                        fontSize={Math.max(10, font - 2)}
                        fill="#0f172a"
                      >
                        {`${fmtMm(s.w)}×${fmtMm(s.h)}`}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          ) : (
            <g>
              <rect
                x={ttX}
                y={ttY}
                width={ttPxW}
                height={ttPxH}
                rx="10"
                fill="#eef2ff"
                stroke="#6366f1"
                strokeWidth="3"
              />
              <text
                x={ttX + ttPxW / 2}
                y={ttY + ttPxH / 2}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={Math.max(11, Math.min(18, ttPxH / 2.5))}
                fill="#0f172a"
              >
                {tt ? `${tt.name} (${fmtMm(tt.widthMm)}×${fmtMm(tt.heightMm)})` : "Main surface"}
              </text>

              {positions.slice(0, legCount).map((p, idx) => {
                const rx = ttX + p * ttPxW;
                const ry = legsY;
                const font = Math.max(10, Math.min(16, Math.min(legPxW, legPxH) / 6));
                return (
                  <g key={`leg-${idx}`}>
                    <rect
                      x={rx}
                      y={ry}
                      width={legPxW}
                      height={legPxH}
                      rx="8"
                      fill="#f8fafc"
                      stroke="#64748b"
                      strokeWidth="2"
                    />
                    {legPxW >= 56 && legPxH >= 90 ? (
                      <text
                        x={rx + legPxW / 2}
                        y={ry + legPxH / 2}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fontSize={font}
                        fill="#0f172a"
                      >
                        {leg ? `${fmtMm(legW)}×${fmtMm(legH)}` : "Leg"}
                      </text>
                    ) : null}
                  </g>
                );
              })}
            </g>
          )}
        </svg>
      </div>
    </SvgCard>
  );
}

