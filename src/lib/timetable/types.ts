import { z } from "zod";

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

/** One class period. Times are minutes from midnight, day 0 = Monday. */
export const SlotSchema = z.object({
  day: z.number().int().min(0).max(6),
  start: z.number().int().min(0).max(24 * 60),
  end: z.number().int().min(0).max(24 * 60),
  course: z.string().trim().min(1).max(24),
  courseName: z.string().trim().max(120).optional(),
  section: z.string().trim().max(24).optional(),
  /** Room code as the source gives it, e.g. "C25-A012". */
  room: z.string().trim().max(24).optional(),
  /** CORE, LAB, PE (elective) ... as the source gives it. */
  kind: z.string().trim().max(12).optional(),
});
export type Slot = z.infer<typeof SlotSchema>;

export const TimetableSchema = z.object({
  term: z.string().max(60).optional(),
  source: z.enum(["kaya", "paste", "manual", "demo"]),
  slots: z.array(SlotSchema).max(150),
  updatedAt: z.string(),
});
export type Timetable = z.infer<typeof TimetableSchema>;

export const toMinutes = (hhmm: string): number => {
  const m = /^(\d{1,2})[:.](\d{2})/.exec(hhmm.trim());
  if (!m) return NaN;
  return Number(m[1]) * 60 + Number(m[2]);
};

export const fmtTime = (min: number): string =>
  `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** "Mon", "monday", "MO", 0 → 0. */
export const parseDay = (v: string | number): number => {
  if (typeof v === "number") return v >= 0 && v <= 6 ? v : NaN;
  const s = v.trim().toLowerCase().slice(0, 2);
  const i = ["mo", "tu", "we", "th", "fr", "sa", "su"].indexOf(s);
  return i;
};

/** "C25-A012" → { campus: "25", wing: "A", floor: 0, num: "07", code: "A012" } */
export interface RoomRef {
  campus: string | null;
  wing: string;
  floor: number;
  num: string;
  code: string;
}

export function parseRoom(raw: string | undefined | null): RoomRef | null {
  if (!raw) return null;
  const m = /^(?:C\s*(\d+)\s*[-/ ]\s*)?([A-Z])\s*-?\s*(\d)(\d{2})$/i.exec(raw.trim());
  if (!m) return null;
  const wing = m[2].toUpperCase();
  return { campus: m[1] ?? null, wing, floor: Number(m[3]), num: m[4], code: `${wing}${m[3]}${m[4]}` };
}

/** Labs run two periods back to back; show them as one block. */
export function mergeSlots(slots: readonly Slot[]): Slot[] {
  const sorted = [...slots].sort((a, b) => a.day - b.day || a.start - b.start);
  const out: Slot[] = [];
  for (const s of sorted) {
    const prev = out[out.length - 1];
    if (prev && prev.day === s.day && prev.end === s.start && prev.course === s.course && prev.room === s.room) {
      out[out.length - 1] = { ...prev, end: s.end };
    } else out.push({ ...s });
  }
  return out;
}
