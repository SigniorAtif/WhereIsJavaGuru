"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { HandleForm } from "@/components/app/HandleForm";
import { Wordmark } from "@/components/app/Shell";
import { Handle } from "@/components/ui/Person";
import { ImportPanel } from "@/components/timetable/ImportPanel";
import { useApp } from "@/lib/store/context";

const STEPS = ["Your ID", "Timetable", "Friends"] as const;

export default function Onboarding() {
  const { phase, data } = useApp();
  const router = useRouter();
  const [picked, setStep] = useState<0 | 1 | 2 | null>(null);
  // Resume where they left off: no ID yet → 0, no timetable → 1, else 2.
  const step = picked ?? (phase === "ready" ? (!data.me ? 0 : !data.timetable ? 1 : 2) : null);

  useEffect(() => {
    if (phase === "signed-out") router.replace("/signup");
  }, [phase, router]);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pt-6 pb-10">
      <Wordmark />
      <div className="mt-8 flex gap-1.5" aria-label="Progress">
        {STEPS.map((s, i) => (
          <div key={s} className="flex-1">
            <div className={`h-px ${step !== null && i <= step ? "bg-hi" : "bg-line-2"} transition-colors duration-500`} />
            <div className={`mt-2 font-mono text-[10.5px] ${step === i ? "text-hi" : "text-mid"}`}>
              {String(i + 1).padStart(2, "0")} {s}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-10 flex-1">
        {step === 0 && (
          <div className="rise">
            <h1 className="text-[26px] leading-8 tracking-tight">Pick your name.</h1>
            <p className="mt-2 mb-6 text-[14px] text-dim">Like a game ID: a name and a 4-character tag.</p>
            <HandleForm initial={data.me} submitLabel="Continue" onDone={() => setStep(1)} />
          </div>
        )}
        {step === 1 && (
          <div className="rise">
            <h1 className="text-[26px] leading-8 tracking-tight">Bring your timetable.</h1>
            <p className="mt-2 mb-6 text-[14px] text-dim">Straight from Kaya, or from a screenshot.</p>
            <ImportPanel onSaved={() => setStep(2)} />
            <button type="button" onClick={() => setStep(2)} className="mt-6 text-[13px] text-mid hover:text-hi">
              Skip for now
            </button>
          </div>
        )}
        {step === 2 && data.me && (
          <div className="rise">
            <h1 className="text-[26px] leading-8 tracking-tight">Now your people.</h1>
            <p className="mt-2 text-[14px] text-dim">Send friends your ID. Once they add you back, you see each other&apos;s week.</p>
            <div className="mt-6 rounded-2xl border border-line bg-plate px-4 py-6 text-center">
              <Handle name={data.me.name} tag={data.me.tag} className="text-[28px] tracking-tight" />
            </div>
            <Link href="/app/friends" className="mt-6 block rounded-xl bg-hi py-3 text-center text-[14px] text-ink">
              Add friends
            </Link>
            <Link href="/app" className="mt-3 block text-center text-[13px] text-mid hover:text-hi">
              Go to the app
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
