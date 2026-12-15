// Campus 25 footprint, in plan units (1 unit = 1 px of a Google Maps tile, ~0.45 m).
// North + east wings: traced from the map tile's building fill (scripts in the
// project notes). South complex (dome court, library, SW hexagon): placed by eye
// from the satellite view and joined to the traced outline along y = 450.
// Edit here if the real building differs; rooms are generated from this file.

export type Pt = readonly [number, number];
export type Poly = readonly Pt[];

export interface Block {
  id: string;
  outline: Poly;
  holes: Poly[];
}

const NORTH_OUTLINE: Poly = [[60, 216], [81, 216], [81, 165], [126, 165], [126, 114], [87, 114], [90, 72], [132, 72], [132, 108], [138, 114], [309, 111], [309, 117], [312, 117], [312, 195], [351, 195], [351, 204], [345, 207], [348, 225], [366, 225], [366, 222], [465, 222], [465, 240], [534, 237], [531, 198], [579, 198], [579, 234], [543, 234], [543, 324], [699, 324], [699, 318], [705, 315], [705, 279], [750, 279], [750, 321], [711, 324], [705, 330], [705, 372], [756, 372], [756, 426], [774, 426], [774, 435], [777, 435], [774, 534], [780, 543], [816, 543], [816, 588], [780, 588], [777, 576], [711, 579], [711, 609], [708, 606], [642, 609], [642, 645], [639, 648], [573, 648], [576, 645], [576, 600], [525, 600], [519, 447], [468, 447], [465, 381], [519, 378], [522, 330], [516, 330], [498, 309], [462, 309], [462, 315], [453, 327], [456, 363], [387, 363], [387, 351], [372, 351], [363, 360], [360, 381], [369, 384], [372, 450], [303, 450], [303, 381], [270, 381], [270, 396], [267, 396], [270, 432], [267, 435], [201, 435], [201, 423], [186, 423], [189, 459], [183, 459], [180, 465], [147, 462], [147, 456], [141, 453], [141, 429], [153, 420], [180, 420], [183, 417], [183, 399], [138, 399], [138, 366], [84, 366], [84, 318], [63, 318]];

const NORTH_HOLES: Poly[] = [
  [[150, 198], [297, 192], [297, 228], [246, 228], [246, 294], [297, 297], [297, 324], [201, 324], [201, 336], [186, 336], [165, 315], [165, 300], [204, 297], [204, 288], [201, 288], [201, 234], [198, 231], [150, 231]],
  [[537, 411], [633, 414], [633, 405], [651, 405], [669, 426], [678, 429], [678, 444], [639, 447], [639, 480], [642, 480], [645, 519], [666, 522], [666, 537], [657, 546], [540, 543], [540, 516], [585, 516], [588, 513], [588, 450], [585, 447], [537, 447]],
];

const SOUTH_OUTLINE: Poly = [
  [303, 450], [519, 447], [525, 600], [529, 600], [529, 705], [271, 705], [271, 592],
  [236, 592], [230, 650], [241, 675], [230, 705], [148, 710], [96, 690], [45, 650],
  [40, 550], [81, 530], [101, 500], [148, 490], [230, 515], [236, 552], [292, 552],
  [292, 450],
];

/** Open court around the star-roofed pavilion. */
const DOME_COURT: Poly = [[318, 480], [505, 480], [505, 570], [318, 570]];

export const BLOCKS: Block[] = [
  { id: "north", outline: NORTH_OUTLINE, holes: NORTH_HOLES },
  { id: "south", outline: SOUTH_OUTLINE, holes: [DOME_COURT] },
];

/** The star-roofed pavilion standing in the dome court. */
export const DOME = { cx: 412, cy: 525, r: 40, points: 10 } as const;

/** Whole-site bounds, used to centre the plan. */
export const BOUNDS = (() => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const b of BLOCKS)
    for (const [x, y] of b.outline) {
      x0 = Math.min(x0, x); y0 = Math.min(y0, y);
      x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
  return { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
})();

/** Floors as numbered in room codes: A012 is floor 0, A218 is floor 2. */
export const FLOORS = [0, 1, 2, 3] as const;
export type Floor = (typeof FLOORS)[number];

export const floorName = (f: number) => (f === 0 ? "Ground" : `Floor ${f}`);
export const floorShort = (f: number) => (f === 0 ? "G" : `F${f}`);
