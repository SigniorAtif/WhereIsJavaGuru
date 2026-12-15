import type { Block, Poly, Pt } from "./shape";

export function pointInPoly([x, y]: Pt, poly: Poly): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function pointInBlock(p: Pt, block: Block): boolean {
  return pointInPoly(p, block.outline) && !block.holes.some((h) => pointInPoly(p, h));
}

export function pointOnSite(p: Pt, blocks: readonly Block[]): boolean {
  return blocks.some((b) => pointInBlock(p, b));
}

/** Star polygon used for the dome pavilion roof. */
export function starPoints(cx: number, cy: number, r: number, points: number, inner = 0.62): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < points * 2; i++) {
    const a = (Math.PI * i) / points - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * inner;
    out.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  return out;
}

export const polyPath = (poly: Poly) =>
  poly.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ") + " Z";
