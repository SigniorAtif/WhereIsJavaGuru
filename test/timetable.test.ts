import assert from "node:assert/strict";
import { test } from "node:test";
import { parseKayaDashboard } from "../src/lib/timetable/kaya";
import { parsePasted } from "../src/lib/timetable/paste";
import { freeTogether, statusAt } from "../src/lib/timetable/status";
import { mergeSlots, parseRoom, type Slot } from "../src/lib/timetable/types";
import { parseHandle, randomTag, validateName } from "../src/lib/handle";
import { locate } from "../src/campus/rooms";
import { isKiitEmail, rollFromEmail } from "../src/lib/kiit";
import { KAYA_HTML } from "./fixtures";

test("kaya: reads chips, skips non-chips, never keeps phone numbers", () => {
  const { term, slots } = parseKayaDashboard(KAYA_HTML);
  assert.equal(term, "2027 Spring Timetable");
  assert.equal(slots.length, 2);
  assert.deepEqual(slots[0], {
    day: 1, start: 600, end: 660, course: "OOPJ", courseName: "Object Oriented Programming using Java",
    section: "S4-CS42", room: "C25-A012", kind: "CORE",
  });
  assert.equal(slots[1].courseName, "Operating Systems Lab & Shell");
  assert.equal(slots[1].day, 3);
  assert.equal(slots[1].start, 14 * 60);
  assert.ok(!JSON.stringify(slots).includes("9000000"));
});

test("paste: JSON in a code fence, with loose day and time forms", () => {
  const r = parsePasted('Sure!\n```json\n{"slots":[{"day":"Monday","start":"9:00","end":"10:00","course":"DM","room":"C25-A010"},{"day":"tue","time":"02:00 - 03:00","course":"OS"}]}\n```');
  assert.deepEqual(r.errors, []);
  assert.equal(r.slots.length, 2);
  assert.equal(r.slots[0].start, 540);
  // 12-hour afternoon time is read as 14:00.
  assert.equal(r.slots[1].start, 14 * 60);
  assert.equal(r.slots[1].day, 1);
});

test("paste: line format and bad lines", () => {
  const r = parsePasted("Mon 09:00-10:00 OOPJ C25-A012\nnonsense line\nFri 15:00-16:00 EOD");
  assert.equal(r.slots.length, 2);
  assert.equal(r.errors.length, 1);
  assert.equal(r.slots[1].room, undefined);
});

test("paste: truncated JSON gives a clear error", () => {
  assert.match(parsePasted('{"slots":[{"day":"Mon"').errors[0], /cut off/);
});

const S = (day: number, h0: number, h1: number, course: string, room = "C25-A012"): Slot => ({ day, start: h0 * 60, end: h1 * 60, course, room });

test("status: class, gap, before, done, off", () => {
  const slots = [S(0, 9, 10, "OOPJ"), S(0, 10, 11, "COA"), S(0, 13, 14, "DBMS"), S(2, 9, 10, "DM")];
  assert.equal(statusAt(slots, { day: 0, t: 9 * 60 + 30 }).kind, "class");
  const gap = statusAt(slots, { day: 0, t: 12 * 60 });
  assert.equal(gap.kind, "free");
  assert.equal(gap.kind === "free" && gap.until, 13 * 60);
  assert.equal(statusAt(slots, { day: 0, t: 8 * 60 }).kind, "before");
  assert.equal(statusAt(slots, { day: 0, t: 15 * 60 }).kind, "done");
  assert.equal(statusAt(slots, { day: 1, t: 10 * 60 }).kind, "off");
  assert.equal(statusAt([], { day: 1, t: 10 * 60 }).kind, "unknown");
});

test("status: a two-period lab is one class until it ends", () => {
  const lab = [S(1, 9, 10, "VE", "C25-A103"), S(1, 10, 11, "VE", "C25-A103")];
  assert.equal(mergeSlots(lab).length, 1);
  const s = statusAt(lab, { day: 1, t: 9 * 60 + 10 });
  assert.equal(s.kind === "class" && s.until, 11 * 60);
});

test("freeTogether: gaps nobody has class, at least 30 minutes", () => {
  const a = [S(0, 9, 11, "X"), S(0, 13, 14, "Y")];
  const b = [S(0, 10, 12, "Z"), S(0, 15, 16, "W")];
  assert.deepEqual(freeTogether([a, b], 0, 8 * 60, 18 * 60), [
    { start: 480, end: 540 },
    { start: 720, end: 780 },
    { start: 840, end: 900 },
    { start: 960, end: 1080 },
  ]);
});

test("rooms: codes parse to wing, floor, number; C25 rooms land on the plan", () => {
  assert.deepEqual(parseRoom("C25-A218"), { campus: "25", wing: "A", floor: 2, num: "18", code: "A218" });
  assert.equal(parseRoom("B-203")?.code, "B203");
  assert.equal(parseRoom("Lab 3"), null);
  assert.equal(locate("C25-A012")?.onMap, true);
  assert.equal(locate("C15-B201")?.onMap, false);
});

test("handles: parse, validate, random tags avoid 0/O/1/I", () => {
  assert.deepEqual(parseHandle("  Java Guru # oopj "), { name: "Java Guru", tag: "OOPJ" });
  assert.equal(parseHandle("nohash"), null);
  assert.equal(parseHandle("ab#1234"), null);
  assert.equal(validateName("Ay"), "At least 3 characters.");
  for (let i = 0; i < 200; i++) assert.match(randomTag(), /^[A-HJ-NP-Z2-9]{4}$/);
});

test("kiit: only @kiit.ac.in emails pass, and the roll number comes from the email", () => {
  assert.equal(isKiitEmail("2512345@kiit.ac.in"), true);
  assert.equal(isKiitEmail(" Someone@KIIT.AC.IN "), true);
  assert.equal(isKiitEmail("someone@gmail.com"), false);
  assert.equal(isKiitEmail("x@kiit.ac.in.evil.com"), false);
  assert.equal(isKiitEmail("x@notkiit.ac.in"), false);
  assert.equal(isKiitEmail(null), false);
  assert.equal(rollFromEmail("2512345@kiit.ac.in"), "2512345");
  assert.equal(rollFromEmail("first.last@kiit.ac.in"), "");
});
