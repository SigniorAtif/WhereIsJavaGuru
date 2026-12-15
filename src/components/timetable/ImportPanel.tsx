"use client";

import { useMemo, useState } from "react";
import { IconCopy } from "@/components/ui/icons";
import { rollFromEmail } from "@/lib/kiit";
import { useApp } from "@/lib/store/context";
import { SAMPLE_TIMETABLE } from "@/lib/store/demo-seed";
import { LLM_PROMPT, parsePasted } from "@/lib/timetable/paste";
import { DAYS, fmtTime, mergeSlots, type Slot, type Timetable } from "@/lib/timetable/types";
import { forgetKaya, hasRememberedKaya, recallKaya, rememberKaya } from "@/lib/vault";

type Tab = "kaya" | "paste";

function Preview({ slots }: { slots: Slot[] }) {
  const merged = mergeSlots(slots);
  const days = DAYS.slice(0, 6).map((d, i) => ({ d, list: merged.filter((s) => s.day === i) }));
  return (
    <div className="grid grid-cols-6 gap-1 rounded-xl border border-line bg-ink p-2">
      {days.map(({ d, list }) => (
        <div key={d} className="min-w-0">
          <div className="mb-1 text-center font-mono text-[10px] text-mid">{d}</div>
          <div className="flex flex-col gap-1">
            {list.map((s) => (
              <div key={`${s.start}${s.course}`} className="truncate rounded border border-line-2 px-1 py-0.5 text-center" title={`${s.course} ${fmtTime(s.start)}–${fmtTime(s.end)} ${s.room ?? ""}`}>
                <div className="truncate text-[10.5px] leading-3.5">{s.course}</div>
                <div className="truncate font-mono text-[9px] leading-3 text-mid">{fmtTime(s.start)}</div>
              </div>
            ))}
            {list.length === 0 && <div className="text-center font-mono text-[10px] text-line-2">—</div>}
          </div>
        </div>
      ))}
    </div>
  );
}

const input =
  "w-full rounded-xl border border-line-2 bg-ink px-3.5 py-3 text-[15px] outline-none placeholder:text-mid focus:border-dim";

export function ImportPanel({ onSaved, compact = false }: { onSaved: () => void; compact?: boolean }) {
  const { store, reload, data } = useApp();
  const [tab, setTab] = useState<Tab>("kaya");
  const [roll, setRoll] = useState(() => rollFromEmail(data.email));
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [saved, setSaved] = useState(hasRememberedKaya);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pasted, setPasted] = useState("");
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState<Timetable | null>(null);

  const parsed = useMemo(() => (pasted.trim() ? parsePasted(pasted) : null), [pasted]);

  const runKaya = async (creds?: { username: string; password: string }) => {
    setBusy(true);
    setError(null);
    try {
      const body = creds ?? { username: roll.trim(), password };
      const res = await fetch("/api/kaya", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Import failed.");
      if (remember && !creds) await rememberKaya(body.username, body.password);
      setPassword("");
      setResult({ term: data.term, source: "kaya", slots: data.slots, updatedAt: new Date().toISOString() });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import failed.");
    } finally {
      setBusy(false);
    }
  };

  const save = async (t: Timetable) => {
    setBusy(true);
    try {
      await store.saveTimetable(t);
      await reload();
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex items-baseline justify-between">
          <div className="text-[15px]">{result.term ?? "Your timetable"}</div>
          <div className="font-mono text-[11px] text-mid">{result.slots.length} periods</div>
        </div>
        <Preview slots={result.slots} />
        <div className="flex gap-2">
          <button type="button" disabled={busy} onClick={() => save(result)} className="flex-1 rounded-xl bg-hi py-3 text-[14px] text-ink disabled:opacity-50">
            {busy ? "Saving…" : "Looks right, save it"}
          </button>
          <button type="button" onClick={() => setResult(null)} className="rounded-xl border border-line-2 px-4 text-[13px] text-dim">
            Back
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-plate p-1">
        {(
          [
            ["kaya", "From Kaya"],
            ["paste", "From a screenshot"],
          ] as const
        ).map(([t, label]) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              setTab(t);
              setError(null);
            }}
            className={`rounded-lg py-2 text-[13px] transition-colors ${tab === t ? "bg-hi text-ink" : "text-mid hover:text-hi"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "kaya" ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void runKaya();
          }}
        >
          {saved && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-line-2 p-3">
              <div className="text-[13px] text-dim">Kaya login saved on this device</div>
              <div className="flex gap-3 text-[13px]">
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const c = await recallKaya();
                    if (c) void runKaya(c);
                    else setSaved(false);
                  }}
                  className="text-hi underline-offset-4 hover:underline"
                >
                  Refresh
                </button>
                <button
                  type="button"
                  onClick={() => {
                    forgetKaya();
                    setSaved(false);
                  }}
                  className="text-mid hover:text-hi"
                >
                  Forget
                </button>
              </div>
            </div>
          )}
          <input className={input} inputMode="numeric" autoComplete="username" placeholder="Roll number" value={roll} onChange={(e) => setRoll(e.target.value)} required />
          <input className={input} type="password" autoComplete="current-password" placeholder="Kaya password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <label className="flex items-center gap-2.5 text-[13px] text-dim">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-4 accent-[var(--color-accent)]" />
            Remember on this device, encrypted
          </label>
          <button type="submit" disabled={busy} className="rounded-xl bg-hi py-3 text-[14px] text-ink disabled:opacity-50">
            {busy ? "Reading Kaya…" : "Import from Kaya"}
          </button>
          {!compact && (
            <p className="text-[12px] leading-5 text-mid">
              Your login goes once, over HTTPS, to our import function. It signs in to kaya.cse.kiit.ac.in, reads your
              published timetable, signs out, and forgets the password. Only the timetable is saved. Faculty phone
              numbers on that page are never read.
            </p>
          )}
        </form>
      ) : (
        <div className="flex flex-col gap-3">
          <ol className="flex flex-col gap-2.5 text-[13px] text-dim">
            <li>
              <span className="mr-2 font-mono text-mid">1</span>Screenshot your timetable.
            </li>
            <li className="flex items-center justify-between gap-3">
              <span>
                <span className="mr-2 font-mono text-mid">2</span>Paste it into ChatGPT, Gemini or Claude with this prompt.
              </span>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(LLM_PROMPT);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="flex shrink-0 items-center gap-1.5 rounded-lg border border-line-2 px-2.5 py-1.5 text-[12px] text-hi"
              >
                <IconCopy /> {copied ? "Copied" : "Copy prompt"}
              </button>
            </li>
            <li>
              <span className="mr-2 font-mono text-mid">3</span>Paste the reply here.
            </li>
          </ol>
          <textarea
            className={`${input} h-36 resize-none font-mono text-[12px]`}
            placeholder={'{"slots":[{"day":"Mon","start":"09:00",…}]}'}
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
          />
          {parsed && (
            <div className="text-[12px]">
              {parsed.slots.length > 0 && <span className="text-free">{parsed.slots.length} periods read. </span>}
              {parsed.errors.slice(0, 3).map((e) => (
                <div key={e} className="text-mid">
                  {e}
                </div>
              ))}
            </div>
          )}
          <button
            type="button"
            disabled={!parsed || parsed.slots.length === 0}
            onClick={() => parsed && setResult({ source: "paste", slots: parsed.slots, updatedAt: new Date().toISOString() })}
            className="rounded-xl bg-hi py-3 text-[14px] text-ink disabled:opacity-40"
          >
            Preview
          </button>
        </div>
      )}

      {error && <div className="rounded-xl border border-[#ff8fa3]/40 px-3.5 py-2.5 text-[13px] text-[#ff8fa3]">{error}</div>}

      {store.mode === "demo" && (
        <button type="button" onClick={() => setResult({ ...SAMPLE_TIMETABLE(), updatedAt: new Date().toISOString() })} className="text-[12px] text-mid underline-offset-4 hover:text-hi hover:underline">
          Demo: use a sample timetable instead
        </button>
      )}
    </div>
  );
}
