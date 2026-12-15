"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo } from "react";
import { LegalLinks } from "@/components/app/Legal";
import { Wordmark } from "@/components/app/Shell";
import { locate } from "@/campus/rooms";
import type { Placement } from "@/lib/placements";
import { useApp } from "@/lib/store/context";
import { DEMO_FRIENDS, demoTimetable } from "@/lib/store/demo-seed";
import { statusAt } from "@/lib/timetable/status";

const Campus3D = dynamic(() => import("@/components/campus/Campus3D"), { ssr: false });

/** Made-up friends at a fixed moment (Tuesday 11:20), so the hero always has pins. */
function useHeroPins(): Placement[] {
  return useMemo(
    () =>
      DEMO_FRIENDS.map((f) => {
        const tt = demoTimetable(f.seed, f.section);
        const status = statusAt(tt.slots, { day: 1, t: 11 * 60 + 20 });
        const person = { ...f, isMe: false, slots: tt.slots, hasTimetable: true };
        return { person, status, loc: status.kind === "class" ? locate(status.slot.room) : null };
      }),
    [],
  );
}

export default function Landing() {
  const { phase, data } = useApp();
  const pins = useHeroPins();
  const signedIn = phase === "ready";

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden">
      <header className="relative z-10 flex h-14 items-center justify-between px-5 md:px-8">
        <Wordmark />
        {!signedIn && (
          <Link href="/login" className="text-[13px] text-dim hover:text-hi">
            Sign in
          </Link>
        )}
      </header>

      <div className="relative grid flex-1 grid-rows-[minmax(300px,46vh)_auto] md:grid-cols-[minmax(380px,0.85fr)_1.15fr] md:grid-rows-1">
        <div className="relative order-1 md:order-2">
          <div className="absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_55%,transparent_85%)]">
            <div className="hairline-grid absolute inset-0 opacity-50" />
          </div>
          <Campus3D className="absolute inset-0" placements={pins} autoplay />
        </div>

        <div className="relative z-10 order-2 flex flex-col justify-center px-5 pb-12 md:order-1 md:px-8 md:pb-24">
          <div className="font-mono text-[11px] tracking-wide text-mid uppercase">Where Is Java Guru · KIIT Campus 25</div>
          <h1 className="mt-3 max-w-[14ch] text-[38px] leading-[1.04] font-medium tracking-[-0.03em] md:text-[56px]">
            Who&apos;s free, who&apos;s in class, and which room.
          </h1>
          <p className="mt-4 max-w-[42ch] text-[15px] leading-6 text-dim">
            Pull your timetable from Kaya, add friends by ID, and see everyone&apos;s week side by side, with each of them pinned on
            the building.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            {signedIn ? (
              <Link href={data.me ? "/app" : "/onboarding"} className="rounded-full bg-hi px-5 py-3 text-[14px] text-ink">
                Open the app
              </Link>
            ) : (
              <>
                <Link href="/login" className="rounded-full bg-hi px-5 py-3 text-[14px] text-ink">
                  Sign in with KIIT Google
                </Link>
                <span className="text-[12.5px] text-mid">@kiit.ac.in accounts only</span>
              </>
            )}
          </div>
          <LegalLinks className="mt-8" />
        </div>
      </div>
    </div>
  );
}
