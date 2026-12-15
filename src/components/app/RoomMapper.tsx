"use client";

// Fix the room numbering by hand: click a cell, type its real wing and number,
// copy the JSON into src/campus/rooms.json. Edits persist in this browser.
import { useMemo, useState } from "react";
import { polyPath, starPoints } from "@/campus/geometry";
import { locate, ROOMS, type RoomCell } from "@/campus/rooms";
import { BLOCKS, BOUNDS, DOME } from "@/campus/shape";
import { useApp } from "@/lib/store/context";

const KEY = "wijg:rooms-edit";
const PAD = 20;
type Cell = RoomCell & { i: number };

export default function RoomMapper() {
  const { people } = useApp();
  // Client-only component (see RoomMapperPage), so localStorage is safe here.
  const [cells, setCells] = useState<Cell[]>(() => {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Cell[]) : ROOMS.map((r, i) => ({ ...r, i }));
  });
  const [sel, setSel] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const save = (next: Cell[]) => {
    setCells(next);
    localStorage.setItem(KEY, JSON.stringify(next));
  };

  // Room codes in loaded timetables that don't land on the plan.
  const missing = useMemo(() => {
    const keys = new Set(cells.filter((c) => c.n).map((c) => c.wing + c.n));
    const out = new Set<string>();
    for (const p of people)
      for (const s of p.slots) {
        const l = locate(s.room);
        if (l && (!l.campus || l.campus === "25") && !keys.has(l.wing + l.num)) out.add(l.code);
      }
    return [...out].sort();
  }, [people, cells]);

  const dupes = useMemo(() => {
    const seen = new Map<string, number>();
    for (const c of cells) if (c.n) seen.set(c.wing + c.n, (seen.get(c.wing + c.n) ?? 0) + 1);
    return new Set([...seen].filter(([, n]) => n > 1).map(([k]) => k));
  }, [cells]);

  const cur = sel === null ? null : cells[sel];
  const update = (patch: Partial<RoomCell>) => sel !== null && save(cells.map((c, i) => (i === sel ? { ...c, ...patch } : c)));
  const json = JSON.stringify(
    { version: 1, generated: false, rooms: cells.filter((c) => c.n).map(({ n, wing, x, y, w, h }) => ({ n, wing, x, y, w, h })) },
    null,
    0,
  ).replace(/},{/g, "},\n{");

  return (
    <div className="grid min-h-dvh grid-cols-1 gap-4 p-4 lg:grid-cols-[1fr_320px]">
      <svg viewBox={`${BOUNDS.x0 - PAD} ${BOUNDS.y0 - PAD} ${BOUNDS.w + PAD * 2} ${BOUNDS.h + PAD * 2}`} className="w-full rounded-2xl border border-line bg-ink">
        {BLOCKS.map((b) => (
          <path key={b.id} d={polyPath(b.outline) + " " + b.holes.map(polyPath).join(" ")} fillRule="evenodd" fill="var(--color-plate-2)" stroke="var(--color-line-2)" />
        ))}
        <path d={polyPath(starPoints(DOME.cx, DOME.cy, DOME.r, DOME.points))} fill="none" stroke="var(--color-line-2)" />
        {cells.map((c, i) => {
          const dupe = c.n && dupes.has(c.wing + c.n);
          return (
            <g key={i} onClick={() => setSel(i)} className="cursor-pointer">
              <rect
                x={c.x}
                y={c.y}
                width={c.w}
                height={c.h}
                fill={sel === i ? "var(--color-accent)" : "transparent"}
                fillOpacity={0.25}
                stroke={dupe ? "#ff8fa3" : sel === i ? "var(--color-accent)" : c.n ? "var(--color-dim)" : "var(--color-line-2)"}
              />
              <text x={c.x + 3} y={c.y + 10} fontSize={8} className="font-mono" fill={c.n ? "var(--color-hi)" : "var(--color-mid)"}>
                {c.n ? `${c.wing}·${c.n}` : "—"}
              </text>
            </g>
          );
        })}
      </svg>

      <aside className="flex flex-col gap-4 text-[13px]">
        <div>
          <h1 className="text-[18px]">Room mapper</h1>
          <p className="mt-1 text-mid">
            Click a cell, set its wing and two-digit number (the same cell is that room on every floor: A012, A112, A212). Clear the
            number for stairs, toilets and anything that isn&apos;t a room. Then copy the JSON into <code>src/campus/rooms.json</code>.
          </p>
        </div>
        {cur ? (
          <div className="flex gap-2">
            <select value={cur.wing} onChange={(e) => update({ wing: e.target.value })} className="rounded-lg border border-line-2 bg-ink px-2 py-2">
              {"ABCDEFGH".split("").map((w) => (
                <option key={w}>{w}</option>
              ))}
            </select>
            <input
              autoFocus
              value={cur.n}
              onChange={(e) => update({ n: e.target.value.replace(/\D/g, "").slice(0, 2) })}
              onBlur={(e) => e.target.value.length === 1 && update({ n: e.target.value.padStart(2, "0") })}
              placeholder="number"
              className="w-24 rounded-lg border border-line-2 bg-ink px-3 py-2 font-mono"
            />
            <button type="button" onClick={() => update({ n: "" })} className="rounded-lg border border-line-2 px-3 text-mid">
              Not a room
            </button>
          </div>
        ) : (
          <div className="text-mid">No cell selected.</div>
        )}
        {dupes.size > 0 && <div className="text-[#ff8fa3]">Used twice: {[...dupes].join(", ")}</div>}
        <div>
          <div className="text-mid">In timetables but not on the plan</div>
          <div className="mt-1 font-mono text-[12px]">{missing.length ? missing.join("  ") : "none"}</div>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(json + "\n");
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
            className="rounded-lg bg-hi px-3 py-2 text-ink"
          >
            {copied ? "Copied" : "Copy rooms.json"}
          </button>
          <button
            type="button"
            onClick={() => {
              localStorage.removeItem(KEY);
              setCells(ROOMS.map((r, i) => ({ ...r, i })));
              setSel(null);
            }}
            className="rounded-lg border border-line-2 px-3 py-2 text-mid"
          >
            Reset
          </button>
        </div>
      </aside>
    </div>
  );
}
