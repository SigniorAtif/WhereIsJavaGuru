import { mergeSlots, type Slot } from "./types";

/** A moment in the week: day 0 = Monday, t = minutes since midnight. */
export interface WeekTime {
  day: number;
  t: number;
}

export const weekTimeOf = (d: Date): WeekTime => ({
  day: (d.getDay() + 6) % 7,
  t: d.getHours() * 60 + d.getMinutes(),
});

export type Status =
  | { kind: "class"; slot: Slot; until: number; next: Slot | null }
  | { kind: "free"; since: number; until: number; prev: Slot; next: Slot }
  | { kind: "before"; next: Slot }
  | { kind: "done"; last: Slot }
  | { kind: "off" }
  | { kind: "unknown" };

/** Where someone is at a given week time, from their timetable alone. */
export function statusAt(slots: readonly Slot[] | null | undefined, at: WeekTime): Status {
  if (!slots || slots.length === 0) return { kind: "unknown" };
  const today = mergeSlots(slots.filter((s) => s.day === at.day));
  if (today.length === 0) return { kind: "off" };
  for (let i = 0; i < today.length; i++) {
    const s = today[i];
    if (at.t >= s.start && at.t < s.end) return { kind: "class", slot: s, until: s.end, next: today[i + 1] ?? null };
    if (at.t < s.start) {
      if (i === 0) return { kind: "before", next: s };
      return { kind: "free", since: today[i - 1].end, until: s.start, prev: today[i - 1], next: s };
    }
  }
  return { kind: "done", last: today[today.length - 1] };
}

/** On campus = in class, or in a gap between two classes. */
export const onCampus = (s: Status) => s.kind === "class" || s.kind === "free";
export const isFree = (s: Status) => s.kind !== "class";

export interface Window {
  start: number;
  end: number;
}

/**
 * Gaps where nobody in `people` has class on `day`, inside [from, to).
 * Only gaps of at least `minLen` minutes count.
 */
export function freeTogether(
  people: readonly (readonly Slot[])[],
  day: number,
  from = 8 * 60,
  to = 18 * 60,
  minLen = 30,
): Window[] {
  const busy = people
    .flatMap((slots) => slots.filter((s) => s.day === day))
    .map((s) => ({ start: Math.max(s.start, from), end: Math.min(s.end, to) }))
    .filter((w) => w.end > w.start)
    .sort((a, b) => a.start - b.start);
  const out: Window[] = [];
  let cursor = from;
  for (const b of busy) {
    if (b.start > cursor && b.start - cursor >= minLen) out.push({ start: cursor, end: b.start });
    cursor = Math.max(cursor, b.end);
  }
  if (to - cursor >= minLen) out.push({ start: cursor, end: to });
  return out;
}

/** Earliest/latest class time across people, for sizing a day grid. */
export function dayRange(people: readonly (readonly Slot[])[], day: number): Window | null {
  let start = Infinity;
  let end = -Infinity;
  for (const slots of people)
    for (const s of slots)
      if (s.day === day) {
        start = Math.min(start, s.start);
        end = Math.max(end, s.end);
      }
  return Number.isFinite(start) ? { start, end } : null;
}

export const fmtDuration = (min: number) => {
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
};
