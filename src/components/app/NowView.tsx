"use client";

import Link from "next/link";
import { useMemo } from "react";
import { GroupChips } from "@/components/app/Shell";
import { Avatar, Handle } from "@/components/ui/Person";
import { Scrubber } from "@/components/ui/Scrubber";
import { colorOf } from "@/lib/colors";
import { usePlacements, type Placement } from "@/lib/placements";
import { statusText } from "@/lib/status-text";
import { useApp } from "@/lib/store/context";
import { fmtDuration, freeTogether } from "@/lib/timetable/status";
import { fmtTime } from "@/lib/timetable/types";

function Row({ pl }: { pl: Placement }) {
  const { head, sub } = statusText(pl.status);
  const inClass = pl.status.kind === "class";
  const body = (
    <>
      <Avatar person={pl.person} size={36} ring={pl.person.isMe} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <Handle name={pl.person.isMe ? "You" : pl.person.name} tag={pl.person.tag} className="truncate text-[15px]" />
          <span className="shrink-0 text-[12px]" style={{ color: inClass ? colorOf(pl.person) : undefined }}>
            {head}
          </span>
        </div>
        <div className="mt-0.5 truncate font-mono text-[11.5px] text-mid">{sub}</div>
      </div>
    </>
  );
  const cls = "flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors";
  return pl.loc?.onMap ? (
    <Link href={`/app/map#${pl.person.id}`} className={`${cls} hover:bg-plate-2`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function Section({ title, items, hint }: { title: string; items: Placement[]; hint?: string }) {
  if (items.length === 0) return null;
  return (
    <section className="rise">
      <h2 className="mb-1 flex items-baseline gap-2 px-2 text-[12px] text-mid">
        {title}
        <span className="font-mono text-[11px]">{items.length}</span>
        {hint && <span className="ml-auto font-mono text-[10.5px]">{hint}</span>}
      </h2>
      <div className="flex flex-col gap-0.5">
        {items.map((pl) => (
          <Row key={pl.person.id} pl={pl} />
        ))}
      </div>
    </section>
  );
}

export default function NowView() {
  const { at, data, visible } = useApp();
  const placements = usePlacements();
  const me = placements.find((p) => p.person.isMe);
  const friends = placements.filter((p) => !p.person.isMe);

  const free = friends.filter((p) => p.status.kind === "free");
  const inClass = friends.filter((p) => p.status.kind === "class");
  const away = friends.filter((p) => !["free", "class"].includes(p.status.kind));

  // Next window today when everyone shown (with a timetable) is free.
  const together = useMemo(() => {
    if (!at) return null;
    const withTT = visible.filter((p) => p.hasTimetable);
    if (withTT.length < 2) return null;
    const wins = freeTogether(withTT.map((p) => p.slots), at.day, 8 * 60, 18 * 60, 30);
    const next = wins.find((w) => w.end > at.t + 10);
    return next ? { ...next, start: Math.max(next.start, at.t), n: withTT.length } : null;
  }, [at, visible]);

  if (!me) return null;
  const mine = statusText(me.status);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5">
      <Scrubber />

      <section className="rise rounded-2xl border border-line bg-plate p-4">
        <div className="flex items-center gap-3">
          <Avatar person={me.person} size={44} ring />
          <div className="min-w-0">
            <div className="text-[19px] leading-6 tracking-tight">{mine.head}</div>
            <div className="mt-0.5 font-mono text-[12px] text-mid">{mine.sub}</div>
          </div>
        </div>
        {!me.person.hasTimetable && (
          <Link href="/app/me" className="mt-3 inline-block text-[13px] text-accent underline-offset-4 hover:underline">
            Import your timetable →
          </Link>
        )}
        {together && (
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3">
            <div>
              <div className="text-[12px] text-mid">Everyone here is free</div>
              <div className="font-mono text-[15px] text-free">
                {fmtTime(together.start)}–{fmtTime(together.end)}
                <span className="ml-2 text-[12px] text-mid">{fmtDuration(together.end - together.start)}</span>
              </div>
            </div>
            <div className="flex -space-x-2">
              {visible
                .filter((p) => p.hasTimetable)
                .slice(0, 6)
                .map((p) => (
                  <span key={p.id} className="rounded-full bg-ink">
                    <Avatar person={p} size={26} />
                  </span>
                ))}
            </div>
          </div>
        )}
      </section>

      <GroupChips />

      {friends.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line-2 p-6 text-center">
          <p className="text-[15px]">No friends yet.</p>
          <p className="mt-1 text-[13px] text-mid">
            Send them your ID{data.me && <> <Handle name={data.me.name} tag={data.me.tag} className="text-hi" /></>} or add theirs.
          </p>
          <Link href="/app/friends" className="mt-4 inline-block rounded-full bg-hi px-4 py-2 text-[13px] text-ink">
            Add friends
          </Link>
        </div>
      ) : (
        <>
          <Section title="Free now" items={free} />
          <Section title="In class" items={inClass} hint="tap for the map" />
          <Section title="Not around" items={away} />
        </>
      )}
    </div>
  );
}
