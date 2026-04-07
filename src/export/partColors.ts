/** Stable HSL color from id for part fill on canvas */
export function colorForPartId(id: string): { fill: string; stroke: string } {
  return workshopPartColor(id);
}

/** Soft workshop palette: distinct pastels, readable on screen and print */
export function workshopPartColor(id: string): { fill: string; stroke: string } {
  let h = 0;
  for (let i = 0; i < id.length; i++) {
    h = (h * 31 + id.charCodeAt(i)) % 360;
  }
  return {
    fill: `hsla(${h}, 42%, 90%, 0.98)`,
    stroke: `hsla(${h}, 38%, 38%, 0.92)`,
  };
}
