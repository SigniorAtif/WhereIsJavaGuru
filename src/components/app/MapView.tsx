"use client";

import dynamic from "next/dynamic";
import { useMemo, useState, useSyncExternalStore } from "react";
import FloorPlan from "@/components/campus/FloorPlan";
import { GroupChips } from "@/components/app/Shell";
import { IconBack } from "@/components/ui/icons";
import { Avatar, Handle } from "@/components/ui/Person";
import { Scrubber } from "@/components/ui/Scrubber";
import { FLOORS, floorName, floorShort } from "@/campus/shape";
import { colorOf } from "@/lib/colors";
import { usePlacements, type Placement } from "@/lib/placements";
import { roomText, statusText } from "@/lib/status-text";
import { fmtTime } from "@/lib/timetable/types";

const Campus3D = dynamic(() => import("@/components/campus/Campus3D"), { ssr: false });

const DESKTOP = "(min-width: 900px)";
function useDesktop() {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(DESKTOP);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(DESKTOP).matches,
    () => false,
  );
}

/** Person id from /app/map#id, set by tapping someone on the Now tab. */
function useHashFocus() {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener("hashchange", cb);
      return () => window.removeEventListener("hashchange", cb);
    },
    () => decodeURIComponent(window.location.hash.slice(1)) || null,
    () => null,
  );
}

function PersonCard({ pl, onClose }: { pl: Placement; onClose: () => void }) {
  const { head, sub } = statusText(pl.status);
  const c = colorOf(pl.person);
  const s = pl.status.kind === "class" ? pl.status : null;
  return (
    <div className="rise flex items-start gap-3 rounded-2xl border bg-ink/95 p-3.5 backdrop-blur" style={{ borderColor: c }}>
      <Avatar person={pl.person} size={40} />
      <div className="min-w-0 flex-1">
        <Handle name={pl.person.isMe ? "You" : pl.person.name} tag={pl.person.tag} className="text-[15px]" />
        <div className="mt-0.5 text-[13px]" style={{ color: c }}>
          {head}
          {s?.slot.courseName && <span className="text-mid"> · {s.slot.courseName}</span>}
        </div>
        <div className="mt-0.5 font-mono text-[11.5px] text-mid">{sub}</div>
        {s?.next && (
          <div className="mt-1 font-mono text-[11px] text-mid">
            next {s.next.course} {fmtTime(s.next.start)} · {roomText(s.next.room)}
          </div>
        )}
      </div>
      <button type="button" onClick={onClose} className="px-1 text-mid hover:text-hi" aria-label="Close">
        ×
      </button>
    </div>
  );
}

function FloorRows({ byFloor, onFloor }: { byFloor: Map<number, Placement[]>; onFloor: (f: number) => void }) {
  return (
    <div className="divide-y divide-line rounded-2xl border border-line bg-plate">
      {[...FLOORS].reverse().map((f) => {
        const here = byFloor.get(f) ?? [];
        return (
          <button
            key={f}
            type="button"
            onClick={() => onFloor(f)}
            className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-plate-2"
          >
            <span className="w-7 font-mono text-[12px] text-mid">{floorShort(f)}</span>
            <span className="flex-1 text-[13.5px]">{floorName(f)}</span>
            <span className="flex -space-x-1.5">
              {here.slice(0, 5).map((p) => (
                <span key={p.person.id} className="rounded-full bg-plate">
                  <Avatar person={p.person} size={22} />
                </span>
              ))}
            </span>
            <span className="w-4 text-right font-mono text-[11px] text-mid">{here.length || ""}</span>
          </button>
        );
      })}
    </div>
  );
}

function Elsewhere({ list }: { list: Placement[] }) {
  if (list.length === 0) return null;
  return (
    <div className="rounded-2xl border border-line p-3.5">
      <div className="mb-2 text-[12px] text-mid">Not on the plan</div>
      <div className="flex flex-col gap-2">
        {list.map((p) => (
          <div key={p.person.id} className="flex items-center gap-2.5">
            <Avatar person={p.person} size={24} />
            <span className="flex-1 truncate text-[13px]">{p.person.isMe ? "You" : p.person.name}</span>
            <span className="truncate font-mono text-[11px] text-mid">{statusText(p.status).head}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function MapView() {
  const desktop = useDesktop();
  const placements = usePlacements();
  const hashFocus = useHashFocus();
  const [picked, setPicked] = useState<Placement | null>(null);
  const [floor, setFloor] = useState<number | "all">("all");
  // Desktop: floor flown to in 3D, and whether the camera has landed.
  const [sel, setSel] = useState<number | null>(null);
  const [landed, setLanded] = useState(false);

  const mapped = useMemo(() => placements.filter((p) => p.loc?.onMap), [placements]);
  const elsewhere = useMemo(() => placements.filter((p) => !p.loc?.onMap), [placements]);
  const byFloor = useMemo(() => {
    const m = new Map<number, Placement[]>();
    for (const p of mapped) m.set(p.loc!.floor, [...(m.get(p.loc!.floor) ?? []), p]);
    return m;
  }, [mapped]);

  // Deep link from Now: open that person's floor and fly to them, once per link.
  const [seenHash, setSeenHash] = useState<string | null>(null);
  if (hashFocus && hashFocus !== seenHash) {
    const p = mapped.find((x) => x.person.id === hashFocus);
    if (p) {
      setSeenHash(hashFocus);
      setPicked(p);
      if (desktop) setSel(p.loc!.floor);
      else setFloor(p.loc!.floor);
    }
  }

  // Keep the open card in step with the scrubber.
  const pickedLive = picked ? placements.find((p) => p.person.id === picked.person.id) ?? null : null;

  if (desktop) {
    return (
      <div className="grid h-[calc(100dvh-5.5rem)] grid-cols-[1fr_320px] gap-4">
        <div className="relative overflow-hidden rounded-3xl border border-line bg-ink">
          <Campus3D
            className="absolute inset-0"
            placements={placements}
            interactive
            selectedFloor={sel}
            onSelectFloor={(f) => {
              setLanded(false);
              setSel(f);
            }}
            onSettled={(f) => setLanded(f !== null)}
          />
          {sel !== null && (
            <div className={`absolute inset-0 transition-opacity duration-500 ${landed ? "opacity-100" : "pointer-events-none opacity-0"}`}>
              <FloorPlan
                className="absolute inset-0 bg-ink"
                floor={sel}
                placements={placements}
                focusId={pickedLive?.loc?.floor === sel ? pickedLive.person.id : null}
                onPick={setPicked}
              />
            </div>
          )}
          <div className="pointer-events-none absolute inset-x-4 top-4 flex items-start justify-between">
            {sel === null ? (
              <div className="rounded-full border border-line-2 bg-ink/80 px-3 py-1 font-mono text-[11px] text-dim backdrop-blur">
                Campus 25 · hover a floor
              </div>
            ) : (
              <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-line-2 bg-ink/85 p-1 backdrop-blur">
                <button
                  type="button"
                  onClick={() => {
                    setLanded(false);
                    setSel(null);
                  }}
                  className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] text-dim hover:text-hi"
                >
                  <IconBack /> All floors
                </button>
                {FLOORS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setSel(f)}
                    className={`rounded-full px-2.5 py-1 font-mono text-[11px] ${sel === f ? "bg-hi text-ink" : "text-mid hover:text-hi"}`}
                  >
                    {floorShort(f)}
                  </button>
                ))}
              </div>
            )}
          </div>
          {pickedLive && (
            <div className="absolute right-4 bottom-4 w-80">
              <PersonCard pl={pickedLive} onClose={() => setPicked(null)} />
            </div>
          )}
        </div>
        <aside className="flex min-h-0 flex-col gap-3 overflow-y-auto pb-2">
          <Scrubber />
          <GroupChips />
          <FloorRows
            byFloor={byFloor}
            onFloor={(f) => {
              setLanded(false);
              setSel(f);
            }}
          />
          <div className="flex flex-col gap-1.5">
            {mapped.map((p) => (
              <button
                key={p.person.id}
                type="button"
                onClick={() => {
                  setPicked(p);
                  setSel(p.loc!.floor);
                }}
                className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 text-left hover:bg-plate-2"
              >
                <Avatar person={p.person} size={26} />
                <span className="flex-1 truncate text-[13px]">{p.person.isMe ? "You" : p.person.name}</span>
                <span className="font-mono text-[11px]" style={{ color: colorOf(p.person) }}>
                  {p.loc!.code}
                </span>
              </button>
            ))}
          </div>
          <Elsewhere list={elsewhere} />
        </aside>
      </div>
    );
  }

  // Phone: one floor plan (every floor shares it), dots for people, chips per floor.
  const shownCount = floor === "all" ? mapped.length : (byFloor.get(floor) ?? []).length;
  return (
    <div className="-mx-4 -mt-4 flex h-[calc(100dvh-3.5rem-4.25rem)] flex-col">
      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-line px-4 py-2.5 [scrollbar-width:none]">
        {(["all", ...FLOORS] as const).map((f) => {
          const n = f === "all" ? mapped.length : (byFloor.get(f) ?? []).length;
          return (
            <button
              key={f}
              type="button"
              onClick={() => setFloor(f)}
              className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] ${
                floor === f ? "border-hi bg-hi text-ink" : "border-line-2 text-dim"
              }`}
            >
              {f === "all" ? "All floors" : floorName(f)}
              <span className={`font-mono text-[10.5px] ${floor === f ? "text-ink/60" : "text-mid"}`}>{n}</span>
            </button>
          );
        })}
      </div>

      <div className="relative min-h-0 flex-1">
        <FloorPlan
          className="absolute inset-0"
          align="top"
          floor={floor}
          placements={placements}
          focusId={pickedLive?.person.id ?? null}
          onPick={setPicked}
        />

        {/* Floor notifications: who is where, a line each. */}
        {!pickedLive && (
          <div className="pointer-events-none absolute right-16 bottom-3 left-3 flex flex-col-reverse items-start gap-1.5">
            {(floor === "all" ? mapped : byFloor.get(floor) ?? []).slice(0, 4).map((p, i) => (
              <button
                key={p.person.id}
                type="button"
                onClick={() => setPicked(p)}
                className="rise pointer-events-auto flex items-center gap-2 rounded-full border bg-ink/90 py-1 pr-3 pl-1 backdrop-blur"
                style={{ borderColor: colorOf(p.person), animationDelay: `${i * 70}ms` }}
              >
                <Avatar person={p.person} size={22} />
                <span className="text-[12px]">{p.person.isMe ? "You" : p.person.name}</span>
                <span className="font-mono text-[11px]" style={{ color: colorOf(p.person) }}>
                  {floorShort(p.loc!.floor)} · {p.loc!.code}
                </span>
              </button>
            ))}
            {shownCount === 0 && (
              <div className="rounded-full border border-line-2 bg-ink/85 px-3 py-1.5 text-[12px] text-mid backdrop-blur">
                Nobody {floor === "all" ? "is in class" : `on ${floorName(floor as number).toLowerCase()}`} right now
              </div>
            )}
          </div>
        )}

        {pickedLive && (
          <div className="absolute inset-x-3 bottom-3">
            <PersonCard pl={pickedLive} onClose={() => setPicked(null)} />
          </div>
        )}
      </div>

      <div className="border-t border-line px-4 pt-3 pb-3">
        <Scrubber />
      </div>
    </div>
  );
}
