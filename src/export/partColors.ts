/** Stable HSL color from id for part fill on canvas */
export function colorForPartId(id: string): { fill: string; stroke: string } {
  let h = 0;
  for (let i = 0; i < id.length; i++) {
    h = (h * 31 + id.charCodeAt(i)) % 360;
  }
  const fill = `hsla(${h}, 65%, 82%, 0.95)`;
  const stroke = `hsla(${h}, 70%, 35%, 1)`;
  return { fill, stroke };
}
