// Made-up people and timetables for demo mode. Rooms come from the campus map
// so every dot lands somewhere real on the plan.
import roomsData from "../../campus/rooms.json";
import type { Slot, Timetable } from "../timetable/types";
import type { Profile } from "./types";

export function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CORE = ["OOPJ", "COA", "DM", "OS", "DBMS"];
const LABS = ["OSL", "DBMSL", "OOPJL"];
const ELECTIVES = ["EOD", "IOT", "CNS", "UX"];

const ROOM_NUMS: Record<string, string[]> = {};
for (const r of roomsData.rooms) (ROOM_NUMS[r.wing] ??= []).push(r.n);

function pickRoom(rand: () => number, floor?: number): string {
  const wing = rand() < 0.68 ? "A" : "B";
  const nums = ROOM_NUMS[wing];
  const f = floor ?? Math.floor(rand() * 4);
  return `C25-${wing}${f}${nums[Math.floor(rand() * Math.min(nums.length, 24))]}`;
}

/** A plausible S4 CSE week: mornings of core classes, a lab or two, some afternoons. */
export function demoTimetable(seed: number, section: string): Timetable {
  const rand = mulberry32(seed);
  const slots: Slot[] = [];
  const homeFloor = Math.floor(rand() * 4);
  for (let day = 0; day < 5; day++) {
    const room = pickRoom(rand, rand() < 0.6 ? homeFloor : undefined);
    let p = rand() < 0.75 ? 1 : 0; // P1 = 08:00 ... P10 = 17:00
    const n = 3 + Math.floor(rand() * 3);
    let placedLab = false;
    for (let k = 0; k < n && p < 10; k++) {
      if (!placedLab && rand() < 0.22 && p < 9) {
        const lab = LABS[Math.floor(rand() * LABS.length)];
        const labRoom = pickRoom(rand);
        for (const q of [p, p + 1])
          slots.push({ day, start: (8 + q) * 60, end: (9 + q) * 60, course: lab, section, room: labRoom, kind: "LAB" });
        p += 2;
        placedLab = true;
        continue;
      }
      const elective = rand() < 0.12;
      slots.push({
        day,
        start: (8 + p) * 60,
        end: (9 + p) * 60,
        course: elective ? ELECTIVES[Math.floor(rand() * ELECTIVES.length)] : CORE[Math.floor(rand() * CORE.length)],
        section,
        room: elective ? pickRoom(rand) : room,
        kind: elective ? "PE" : "CORE",
      });
      p += rand() < 0.2 ? 2 : 1;
    }
    if (rand() < 0.45) {
      const q = 7 + Math.floor(rand() * 2);
      if (q > p)
        for (const qq of [q, q + 1])
          slots.push({ day, start: (8 + qq) * 60, end: (9 + qq) * 60, course: CORE[Math.floor(rand() * CORE.length)], section, room: pickRoom(rand), kind: "CORE" });
    }
  }
  return { term: "2027 Spring Timetable", source: "demo", slots, updatedAt: new Date(0).toISOString() };
}

export interface DemoPerson extends Profile {
  section: string;
  seed: number;
}

export const DEMO_FRIENDS: DemoPerson[] = [
  { id: "d-javaguru", name: "Java Guru", tag: "OOPJ", color: 1, section: "S4-CS42", seed: 11 },
  { id: "d-aarav", name: "Aarav", tag: "K7Q2", color: 2, section: "S4-CS42", seed: 23 },
  { id: "d-ishita", name: "Ishita", tag: "M3XP", color: 3, section: "S4-CS12", seed: 37 },
  { id: "d-rohan", name: "Rohan", tag: "B22D", color: 4, section: "S4-CS42", seed: 41 },
  { id: "d-sneha", name: "Sneha", tag: "QW4E", color: 5, section: "S4-CS21", seed: 59 },
  { id: "d-kabir", name: "Kabir", tag: "J9TT", color: 6, section: "S4-CS08", seed: 67 },
];

/** Someone who already asked you. */
export const DEMO_INCOMING: DemoPerson = { id: "d-meera", name: "Meera", tag: "T4KS", color: 7, section: "S4-CS42", seed: 71 };

/** People you can add by handle in the demo; they accept after a moment. */
export const DEMO_DIRECTORY: DemoPerson[] = [
  { id: "d-ananya", name: "Ananya", tag: "PL8Z", color: 2, section: "S4-CS03", seed: 83 },
  { id: "d-arjun", name: "Arjun", tag: "7TQM", color: 4, section: "S4-CS42", seed: 97 },
  DEMO_INCOMING,
  ...DEMO_FRIENDS,
];

/** A full sample week for "use a sample timetable" in demo onboarding. */
export const SAMPLE_TIMETABLE = (): Timetable => ({ ...demoTimetable(5, "S4-CS42"), source: "demo" });
