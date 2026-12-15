import { parseRoom, type RoomRef } from "../lib/timetable/types";
import data from "./rooms.json";
import { FLOORS } from "./shape";

export interface RoomCell {
  /** Two-digit room number within the wing, shared by every floor. */
  n: string;
  wing: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export const ROOMS: RoomCell[] = data.rooms;
const byKey = new Map(ROOMS.map((r) => [r.wing + r.n, r]));

export const roomCode = (cell: Pick<RoomCell, "wing" | "n">, floor: number) => `${cell.wing}${floor}${cell.n}`;

export interface Located extends RoomRef {
  /** The cell on the Campus 25 plan, or null when the room isn't mapped. */
  cell: RoomCell | null;
  /** Campus 25 room that we can draw. */
  onMap: boolean;
}

export function locate(raw: string | undefined | null): Located | null {
  const ref = parseRoom(raw);
  if (!ref) return null;
  if (ref.campus && ref.campus !== "25") return { ...ref, cell: null, onMap: false };
  const cell = byKey.get(ref.wing + ref.num) ?? null;
  return { ...ref, cell, onMap: !!cell && (FLOORS as readonly number[]).includes(ref.floor) };
}

export const cellCenter = (c: RoomCell): [number, number] => [c.x + c.w / 2, c.y + c.h / 2];

/** Spread several dots in one room on a small ring so none hide another. */
export function clusterOffset(i: number, n: number, r = 7): [number, number] {
  if (n <= 1) return [0, 0];
  const a = (Math.PI * 2 * i) / n - Math.PI / 2;
  return [Math.cos(a) * r, Math.sin(a) * r];
}
