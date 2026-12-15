// Screenshot route: the student pastes a screenshot of their timetable into any
// chat AI together with LLM_PROMPT, then pastes the answer back here.
// parsePasted accepts that JSON (fenced or not) and a plain line format.
import { parseDay, SlotSchema, toMinutes, type Slot } from "./types";

export const LLM_PROMPT = `Read the class timetable in the attached screenshot and rewrite it as JSON.

Output ONLY a JSON object, no explanation, in exactly this shape:
{"slots":[{"day":"Mon","start":"09:00","end":"10:00","course":"OOPJ","room":"C25-A012","kind":"CORE","section":"CS42"}]}

Rules:
- One entry per class period. A lab spanning two periods is two entries (or one entry with the full start and end).
- "day" is Mon, Tue, Wed, Thu, Fri, Sat or Sun.
- "start" and "end" are 24-hour HH:MM.
- "course" is the short course code as printed (e.g. OOPJ, DBMS, COA).
- "room" is the room exactly as printed (e.g. C25-A012, A-104). Leave it out if none is shown.
- "kind" is CORE, LAB or ELECTIVE if the timetable says so, otherwise leave it out.
- Do not invent classes. Skip empty cells.`;

export interface PasteResult {
  slots: Slot[];
  errors: string[];
}

function stripFences(text: string) {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  return (fenced ? fenced[1] : text).trim();
}

function fromLoose(o: Record<string, unknown>): Slot | string {
  const day = parseDay((o.day ?? o.d ?? "") as string | number);
  let start = typeof o.start === "number" ? o.start : toMinutes(String(o.start ?? ""));
  let end = typeof o.end === "number" ? o.end : toMinutes(String(o.end ?? ""));
  if ((Number.isNaN(start) || Number.isNaN(end)) && typeof o.time === "string") {
    const m = /(\d{1,2}[:.]\d{2})\s*[-–to]+\s*(\d{1,2}[:.]\d{2})/.exec(o.time);
    if (m) { start = toMinutes(m[1]); end = toMinutes(m[2]); }
  }
  // Timetables printed in 12-hour time: afternoon periods come out before 8 am.
  if (start < 7 * 60) start += 12 * 60;
  if (end <= start && end + 12 * 60 > start) end += 12 * 60;
  const parsed = SlotSchema.safeParse({
    day,
    start,
    end,
    course: String(o.course ?? o.subject ?? o.code ?? "").trim(),
    courseName: o.courseName ? String(o.courseName) : undefined,
    section: o.section ? String(o.section) : undefined,
    room: o.room ? String(o.room) : undefined,
    kind: o.kind || o.type ? String(o.kind ?? o.type).toUpperCase() : undefined,
  });
  if (!parsed.success || day < 0 || end <= start) return `Could not read ${JSON.stringify(o).slice(0, 80)}`;
  return parsed.data;
}

/** Mon 09:00-10:00 OOPJ C25-A012 */
const LINE = /^\s*(mon|tue|wed|thu|fri|sat|sun)\w*\s+(\d{1,2}[:.]\d{2})\s*[-–]\s*(\d{1,2}[:.]\d{2})\s+(\S+)(?:\s+(\S+))?/i;

export function parsePasted(text: string): PasteResult {
  const body = stripFences(text);
  const errors: string[] = [];
  const slots: Slot[] = [];
  if (!body) return { slots, errors: ["Nothing pasted yet."] };

  if (body.startsWith("{") || body.startsWith("[")) {
    let data: unknown;
    try {
      data = JSON.parse(body);
    } catch {
      return { slots, errors: ["That looks like JSON but it is cut off or malformed. Copy the whole reply."] };
    }
    const list = Array.isArray(data) ? data : (data as { slots?: unknown }).slots;
    if (!Array.isArray(list)) return { slots, errors: ['Expected {"slots": [...]}.'] };
    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      const r = fromLoose(item as Record<string, unknown>);
      if (typeof r === "string") errors.push(r);
      else slots.push(r);
    }
  } else {
    for (const line of body.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const m = LINE.exec(line);
      if (!m) { errors.push(`Skipped: ${line.slice(0, 60)}`); continue; }
      const r = fromLoose({ day: m[1], start: m[2], end: m[3], course: m[4], room: m[5] });
      if (typeof r === "string") errors.push(r);
      else slots.push(r);
    }
  }
  return { slots, errors };
}
