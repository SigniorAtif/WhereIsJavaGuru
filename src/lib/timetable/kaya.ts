// Parser for Kaya (kaya.cse.kiit.ac.in) student dashboard HTML.
// Each published slot is a <button data-dashboard-tt-chip ...> whose data-*
// attributes carry course, section, day, "P2 | 09:00-10:00" and room.
// Faculty names and phone numbers are on the same element; they are never read.
import { parseDay, toMinutes, type Slot } from "./types";

const decode = (s: string) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

function attrs(tag: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of tag.matchAll(/([\w-]+)(?:\s*=\s*"([^"]*)")?/g)) out[m[1].toLowerCase()] = decode(m[2] ?? "");
  return out;
}

export interface KayaParse {
  term: string | undefined;
  slots: Slot[];
}

export function parseKayaDashboard(html: string): KayaParse {
  const slots: Slot[] = [];
  for (const m of html.matchAll(/<button\b[^>]*\bdata-dashboard-tt-chip\b[^>]*>/g)) {
    const a = attrs(m[0]);
    const day = parseDay(a["data-day"] ?? "");
    const times = /(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/.exec(a["data-time"] ?? "");
    const course = a["data-course"]?.trim();
    if (day < 0 || Number.isNaN(day) || !times || !course) continue;
    slots.push({
      day,
      start: toMinutes(times[1]),
      end: toMinutes(times[2]),
      course,
      courseName: a["data-course-name"]?.trim() || undefined,
      section: a["data-section-short"]?.trim() || a["data-section"]?.trim() || undefined,
      room: a["data-full-room"]?.trim() || a["data-room"]?.trim() || undefined,
      kind: a["data-type"]?.trim() || undefined,
    });
  }
  const term = /(\d{4}\s+\w+\s+Timetable)/.exec(html)?.[1];
  return { term, slots };
}
