// Generates src/campus/rooms.json: one floor's room cells, shared by every floor
// (A012 sits under A112 and A212). Run with `pnpm rooms`.
//
// Layout: bands of two back-to-back room rows plus a corridor, on a fixed
// lattice; a cell is kept when its corners and centre are all inside the
// footprint. Cells west of WING_SPLIT_X belong to wing A, the rest to wing B,
// numbered band by band, west to east. This is a best guess: the real room
// order is fixed in /dev/rooms, which writes the same JSON shape.
import { writeFileSync } from "node:fs";
import { BLOCKS, DOME } from "../src/campus/shape";
import { pointOnSite } from "../src/campus/geometry";

const ROOM_W = 34;
const ROOM_H = 24;
const WALL = 3;
const CORRIDOR = 12;
const BAND = ROOM_H * 2 + WALL * 2 + CORRIDOR;
const WING_SPLIT_X = 452;
const ORIGIN = { x: 38, y: 70 };

type Cell = { x: number; y: number; w: number; h: number; band: number };

const cells: Cell[] = [];
for (let band = 0; ORIGIN.y + band * BAND < 720; band++) {
  for (const row of [0, 1]) {
    const y = ORIGIN.y + band * BAND + row * (ROOM_H + WALL);
    for (let x = ORIGIN.x; x < 830; x += ROOM_W + WALL) {
      const pts: [number, number][] = [
        [x + 1, y + 1], [x + ROOM_W - 1, y + 1], [x + 1, y + ROOM_H - 1],
        [x + ROOM_W - 1, y + ROOM_H - 1], [x + ROOM_W / 2, y + ROOM_H / 2],
      ];
      if (!pts.every((p) => pointOnSite(p, BLOCKS))) continue;
      const dx = x + ROOM_W / 2 - DOME.cx;
      const dy = y + ROOM_H / 2 - DOME.cy;
      if (Math.hypot(dx, dy) < DOME.r + 14) continue;
      cells.push({ x, y, w: ROOM_W, h: ROOM_H, band });
    }
  }
}

const byWing: Record<string, Cell[]> = { A: [], B: [] };
for (const c of cells) byWing[c.x + c.w / 2 < WING_SPLIT_X ? "A" : "B"].push(c);

const rooms: { n: string; wing: string; x: number; y: number; w: number; h: number }[] = [];
for (const [wing, list] of Object.entries(byWing)) {
  list.sort((a, b) => a.band - b.band || a.y - b.y || a.x - b.x);
  list.forEach((c, i) => {
    rooms.push({ n: String(i + 1).padStart(2, "0"), wing, x: c.x, y: c.y, w: c.w, h: c.h });
  });
}

writeFileSync(
  new URL("../src/campus/rooms.json", import.meta.url),
  JSON.stringify({ version: 1, generated: true, rooms }, null, 0).replace(/},{/g, "},\n{") + "\n",
);
console.log(`rooms: A=${byWing.A.length} B=${byWing.B.length} total=${rooms.length}`);
