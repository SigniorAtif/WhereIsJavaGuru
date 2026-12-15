"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import GoogleButton from "@/components/app/GoogleButton";
import { LegalLinks } from "@/components/app/Legal";
import { Wordmark } from "@/components/app/Shell";
import { KIIT_DOMAIN } from "@/lib/kiit";
import { useApp } from "@/lib/store/context";
import type { GoogleCredential } from "@/lib/store/types";

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";

export default function AuthForm() {
  const { store, phase, data, reload } = useApp();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Remounting the Google button after a failed attempt gives it a fresh nonce.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (phase === "ready") router.replace(data.me ? "/app" : "/onboarding");
  }, [phase, data.me, router]);

  const signIn = async (credential?: GoogleCredential) => {
    setBusy(true);
    setError(null);
    try {
      await store.signInWithGoogle(credential);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setAttempt((n) => n + 1);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-sm flex-col px-5 pt-6 pb-8">
      <Link href="/">
        <Wordmark />
      </Link>
      <div className="mt-[18vh] flex-1">
        <h1 className="text-[28px] leading-9 tracking-tight">Sign in with KIIT.</h1>
        <p className="mt-2 text-[14px] text-dim">
          Use your Google account ending in <span className="font-mono text-hi">@{KIIT_DOMAIN}</span>. Personal Gmail won&apos;t work.
        </p>
        {store.mode === "demo" ? (
          <>
            <p className="mt-4 rounded-xl border border-line-2 px-3 py-2.5 text-[12.5px] leading-5 text-mid">
              Demo mode: no server is set up, so this skips Google and keeps your data in this browser, with made-up friends.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => signIn()}
              className="mt-6 w-full rounded-xl bg-hi py-3 text-[14px] text-ink disabled:opacity-50"
            >
              {busy ? "Signing you in…" : "Continue"}
            </button>
          </>
        ) : GOOGLE_CLIENT_ID ? (
          <div className={`mt-6 ${busy ? "pointer-events-none opacity-50" : ""}`}>
            <GoogleButton key={attempt} clientId={GOOGLE_CLIENT_ID} onCredential={signIn} onError={setError} />
            {busy && <div className="mt-3 text-center text-[13px] text-mid">Signing you in…</div>}
          </div>
        ) : (
          <p className="mt-6 text-[13px] text-mid">Sign-in isn&apos;t switched on yet. Check back soon.</p>
        )}
        {error && <div className="mt-3 text-[13px] text-[#ff8fa3]">{error}</div>}
      </div>
      <LegalLinks className="mt-10" />
    </div>
  );
}
