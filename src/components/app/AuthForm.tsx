"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Wordmark } from "@/components/app/Shell";
import { useApp } from "@/lib/store/context";

export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const { store, phase, data, reload } = useApp();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (phase === "ready") router.replace(data.me ? "/app" : "/onboarding");
  }, [phase, data.me, router]);

  const signup = mode === "signup";
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-sm flex-col px-5 pt-6 pb-10">
      <Link href="/">
        <Wordmark />
      </Link>
      <div className="mt-[18vh]">
        <h1 className="text-[28px] leading-9 tracking-tight">{signup ? "Make an account." : "Welcome back."}</h1>
        <p className="mt-2 text-[14px] text-dim">{signup ? "Use your KIIT email so friends recognise you." : "Sign in to see where everyone is."}</p>
        {store.mode === "demo" && (
          <p className="mt-4 rounded-xl border border-line-2 px-3 py-2.5 text-[12.5px] leading-5 text-mid">
            Demo mode: no server is set up, so your account and data stay in this browser, with made-up friends.
          </p>
        )}
        <form
          className="mt-6 flex flex-col gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError(null);
            try {
              if (signup) await store.signUp(email.trim(), password);
              else await store.signIn(email.trim(), password);
              await reload();
            } catch (err) {
              setError(err instanceof Error ? err.message : "Something went wrong.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <input
            type="email"
            autoComplete="email"
            placeholder={signup ? "roll@kiit.ac.in" : "Email"}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="rounded-xl border border-line-2 bg-ink px-3.5 py-3 text-[15px] outline-none placeholder:text-mid focus:border-dim"
          />
          <input
            type="password"
            autoComplete={signup ? "new-password" : "current-password"}
            placeholder={signup ? "Password, 8+ characters" : "Password"}
            minLength={signup ? 8 : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="rounded-xl border border-line-2 bg-ink px-3.5 py-3 text-[15px] outline-none placeholder:text-mid focus:border-dim"
          />
          {error && <div className="text-[13px] text-[#ff8fa3]">{error}</div>}
          <button type="submit" disabled={busy} className="mt-1 rounded-xl bg-hi py-3 text-[14px] text-ink disabled:opacity-50">
            {busy ? "…" : signup ? "Create account" : "Sign in"}
          </button>
        </form>
        <p className="mt-6 text-[13px] text-mid">
          {signup ? "Have an account? " : "New here? "}
          <Link href={signup ? "/login" : "/signup"} className="text-hi underline-offset-4 hover:underline">
            {signup ? "Sign in" : "Make one"}
          </Link>
        </p>
      </div>
    </div>
  );
}
