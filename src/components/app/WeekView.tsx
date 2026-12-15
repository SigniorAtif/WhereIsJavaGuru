"use client";

import { useMemo, useState } from "react";
import { GroupChips } from "@/components/app/Shell";
import { Avatar } from "@/components/ui/Person";
import { colorOf } from "@/lib/colors";
import { roomText } from "@/lib/status-text";
import { useApp } from "@/lib/store/context";
import { fmtDuration, freeTogether } from "@/lib/timetable/status";
import { DAYS, fmtTime, mergeSlots } from "@/lib/timetable/types";

const FROM = 8 * 60;
const TO = 18 * 60;
const HOUR_PX = 58;
const px = (min: number) => ((min - FROM) / 60) * HOUR_PX;

export default function WeekView() {
  const { at, visible } = useApp();
  const [day, setDay] = useState<number | null>(null);
  const [hidden, setHidden] = useState<Set<string>>(new Set());

  const lanes = visible.filter((p) => !hidden.has(p.id));
  // Opens on today (Monday on a Sunday) until a day is picked.
  const d = day ?? (at ? (at.day > 5 ? 0 : at.day) : 0);
  const together = useMemo(
    () => freeTogether(lanes.filter((p) => p.hasTimetable).map((p) => p.slots), d, FROM, TO, 30),
    [lanes, d],
  );
  const countFor = (i: number) => lanes.filter((p) => p.slots.some((s) => s.day === i)).length;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex gap-1 rounded-xl border border-line bg-plate p-1">
          {DAYS.slice(0, 6).map((name, i) => (
            <button
              key={name}
              type="button"
              onClick={() => setDay(i)}
              className={`relative rounded-lg px-2.5 py-1.5 font-mono text-[12px] transition-colors sm:px-3.5 ${
                d === i ? "bg-hi text-ink" : "text-mid hover:text-hi"
              }`}
            >
              {name}
              {at?.day === i && d !== i && <span className="absolute top-1 right-1 size-1 rounded-full bg-accent" />}
              <span className="sr-only">{countFor(i)} with classes</span>
            </button>
          ))}
        </div>
      </div>

      <GroupChips />

      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
        {visible.map((p) => {
          const off = hidden.has(p.id);
          return (
            <button
              key={p.id}
              type="button"
              onClick={() =>
                setHidden((h) => {
                  const n = new Set(h);
                  if (off) n.delete(p.id);
                  else n.add(p.id);
                  return n;
                })
              }
              className={`flex shrink-0 items-center gap-1.5 rounded-full border py-1 pr-3 pl-1 text-[12px] transition-opacity ${
                off ? "border-line opacity-40" : "border-line-2"
              }`}
              aria-pressed={!off}
            >
              <Avatar person={p} size={22} />
              {p.isMe ? "You" : p.name}
            </button>
          );
        })}
      </div>

      {together.length > 0 && (
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-1 text-[12px] text-mid">
          <span>Free together on {DAYS[d]}:</span>
          {together.map((w) => (
            <span key={w.start} className="font-mono text-free">
              {fmtTime(w.start)}–{fmtTime(w.end)} <span className="text-mid">{fmtDuration(w.end - w.start)}</span>
            </span>
          ))}
        </div>
      )}

      <div className="-mx-4 overflow-x-auto px-4">
        <div className="relative flex min-w-full" style={{ height: px(TO) + 28 }}>
          {/* hour rail */}
          <div className="sticky left-0 z-10 w-11 shrink-0 bg-ink">
            {Array.from({ length: (TO - FROM) / 60 + 1 }, (_, i) => {
              // Hide an hour label that the "now" tag would sit on.
              const near = at && at.day === d && Math.abs(at.t - (FROM + i * 60)) < 14;
              return (
                <div key={i} className={`absolute font-mono text-[10px] text-mid ${near ? "opacity-0" : ""}`} style={{ top: px(FROM + i * 60) + 22 }}>
                  {String(8 + i).padStart(2, "0")}:00
                </div>
              );
            })}
          </div>

          <div className="relative flex flex-1 gap-1.5">
            {/* grid + free bands behind the lanes */}
            <div className="pointer-events-none absolute inset-x-0 top-7 bottom-0">
              {Array.from({ length: (TO - FROM) / 60 + 1 }, (_, i) => (
                <div key={i} className="absolute inset-x-0 h-px bg-line" style={{ top: i * HOUR_PX }} />
              ))}
              {together.map((w) => (
                <div
                  key={w.start}
                  className="absolute inset-x-0 border-y border-free/40 bg-free/[0.06]"
                  style={{ top: px(w.start), height: px(w.end) - px(w.start) }}
                />
              ))}
              {at && at.day === d && at.t >= FROM && at.t <= TO && (
                <div className="absolute inset-x-0 z-20 h-px bg-accent" style={{ top: px(at.t) }}>
                  <span className="absolute -top-2 -left-11 rounded bg-accent px-1 font-mono text-[10px] text-ink">{fmtTime(at.t)}</span>
                </div>
              )}
            </div>

            {lanes.map((p) => {
              const c = colorOf(p);
              const slots = mergeSlots(p.slots.filter((s) => s.day === d));
              return (
                <div key={p.id} className="relative min-w-[84px] flex-1">
                  <div className="flex h-7 items-center justify-center gap-1.5 truncate text-[11.5px] text-dim">
                    <span className="size-1.5 shrink-0 rounded-full" style={{ background: c }} />
                    <span className="truncate">{p.isMe ? "You" : p.name}</span>
                  </div>
                  <div className="absolute inset-x-0 top-7 bottom-0">
                    {!p.hasTimetable && (
                      <div className="absolute inset-x-0 top-2 text-center font-mono text-[10px] text-mid">no timetable</div>
                    )}
                    {slots.map((s) => (
                      <div
                        key={`${s.start}-${s.course}`}
                        className="absolute inset-x-0 overflow-hidden rounded-md border px-1.5 py-1"
                        style={{
                          top: px(s.start) + 1,
                          height: px(s.end) - px(s.start) - 2,
                          borderColor: c,
                          background: `color-mix(in oklab, ${c} 13%, var(--color-ink))`,
                        }}
                        title={`${s.course}${s.courseName ? ` (${s.courseName})` : ""} · ${fmtTime(s.start)}–${fmtTime(s.end)} · ${s.room ?? ""}`}
                      >
                        <div className="truncate text-[12px] leading-4 font-medium" style={{ color: c }}>
                          {s.course}
                        </div>
                        <div className="truncate font-mono text-[10px] leading-4 text-dim">{roomText(s.room)}</div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
