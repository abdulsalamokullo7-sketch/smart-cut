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
    fill: `hsla(${h}, 48%, 91%, 0.99)`,
    stroke: `hsla(${h}, 45%, 34%, 0.96)`,
  };
}
