import { locate } from "@/campus/rooms";
import { floorShort } from "@/campus/shape";
import type { Status } from "./timetable/status";
import { fmtTime } from "./timetable/types";

export function roomText(room: string | undefined) {
  const loc = locate(room);
  if (!loc) return room ?? "room n/a";
  if (loc.campus && loc.campus !== "25") return `C${loc.campus} ${loc.code}`;
  return `${loc.code} · ${floorShort(loc.floor)}`;
}

export function statusText(s: Status): { head: string; sub: string } {
  switch (s.kind) {
    case "class":
      return { head: `In ${s.slot.course}`, sub: `${roomText(s.slot.room)} · till ${fmtTime(s.until)}` };
    case "free":
      return { head: `Free till ${fmtTime(s.until)}`, sub: `then ${s.next.course} · ${roomText(s.next.room)}` };
    case "before":
      return { head: `First class ${fmtTime(s.next.start)}`, sub: `${s.next.course} · ${roomText(s.next.room)}` };
    case "done":
      return { head: "Done for today", sub: `last was ${s.last.course} till ${fmtTime(s.last.end)}` };
    case "off":
      return { head: "No classes today", sub: "free all day" };
    default:
      return { head: "No timetable yet", sub: "hasn't imported one" };
  }
}
