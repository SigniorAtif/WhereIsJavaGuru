"use client";

import { useApp } from "@/lib/store/context";
import { weekTimeOf } from "@/lib/timetable/status";
import { DAYS, fmtTime } from "@/lib/timetable/types";

const FROM = 8 * 60;
const TO = 18 * 60;

/** Look at any moment of the week: who will be where at 2 pm Thursday. */
export function Scrubber() {
  const { at, scrubbed, scrubTo } = useApp();
  if (!at) return <div className="h-[58px]" />;
  const pct = ((Math.min(TO, Math.max(FROM, at.t)) - FROM) / (TO - FROM)) * 100;
  return (
    <div className="rounded-2xl border border-line bg-plate px-3 pt-2.5 pb-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-1">
          {DAYS.slice(0, 6).map((d, i) => (
            <button
              key={d}
              type="button"
              onClick={() => scrubTo({ day: i, t: at.t })}
              className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] transition-colors ${
                at.day === i ? "bg-hi text-ink" : "text-mid hover:text-hi"
              }`}
            >
              {d}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 font-mono text-[12px]">
          <span className={scrubbed ? "text-accent" : "text-hi"}>{fmtTime(at.t)}</span>
          {scrubbed ? (
            <button type="button" onClick={() => scrubTo(null)} className="text-mid underline-offset-2 hover:text-hi hover:underline">
              now
            </button>
          ) : (
            <span className="flex items-center gap-1 text-mid">
              <span className="size-1.5 rounded-full bg-free" /> live
            </span>
          )}
        </div>
      </div>
      <div className="relative mt-2.5 h-5">
        <div className="absolute inset-x-0 top-1/2 h-px bg-line-2" />
        {Array.from({ length: 11 }, (_, i) => (
          <div key={i} className="absolute top-1/2 h-1.5 w-px -translate-y-1/2 bg-line-2" style={{ left: `${i * 10}%` }} />
        ))}
        <div className="pointer-events-none absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-hi bg-ink" style={{ left: `${pct}%` }} />
        <input
          type="range"
          min={FROM}
          max={TO}
          step={5}
          value={Math.min(TO, Math.max(FROM, at.t))}
          aria-label="Time of day"
          onChange={(e) => {
            const t = Number(e.target.value);
            const now = weekTimeOf(new Date());
            scrubTo(t === now.t && at.day === now.day ? null : { day: at.day, t });
          }}
          className="absolute inset-0 w-full cursor-pointer opacity-0"
        />
      </div>
      <div className="mt-1 flex justify-between font-mono text-[10px] text-mid">
        <span>08:00</span>
        <span>13:00</span>
        <span>18:00</span>
      </div>
    </div>
  );
}
