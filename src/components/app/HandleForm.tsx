"use client";

import { useState } from "react";
import { cleanTag, randomTag, validateName, validateTag } from "@/lib/handle";
import { useApp } from "@/lib/store/context";
import type { Profile } from "@/lib/store/types";

export function HandleForm({ initial, submitLabel, onDone }: { initial?: Profile | null; submitLabel: string; onDone: () => void }) {
  const { store, reload } = useApp();
  const [name, setName] = useState(initial?.name ?? "");
  const [tag, setTag] = useState(initial?.tag ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const shownTag = tag || "····";

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const t = tag || randomTag();
        const bad = validateName(name) ?? validateTag(t);
        if (bad) return setError(bad);
        setBusy(true);
        setError(null);
        try {
          await store.claimHandle(name, t);
          await reload();
          onDone();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Could not save.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="rounded-2xl border border-line bg-plate px-4 py-5 text-center">
        <span className="text-[28px] tracking-tight">{name.trim() || "Your name"}</span>
        <span className="font-mono text-[28px] text-mid">#{shownTag}</span>
      </div>
      <div className="flex gap-2">
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={16}
          placeholder="Name"
          aria-label="Name"
          className="min-w-0 flex-1 rounded-xl border border-line-2 bg-ink px-3.5 py-3 text-[15px] outline-none placeholder:text-mid focus:border-dim"
        />
        <div className="flex items-center rounded-xl border border-line-2 bg-ink pl-3 focus-within:border-dim">
          <span className="font-mono text-mid">#</span>
          <input
            value={tag}
            onChange={(e) => setTag(cleanTag(e.target.value).replace(/[^A-Z0-9]/g, "").slice(0, 4))}
            placeholder="AUTO"
            aria-label="Tag"
            className="w-16 bg-transparent px-1.5 py-3 font-mono text-[15px] uppercase outline-none placeholder:text-mid"
          />
          <button type="button" onClick={() => setTag(randomTag())} className="px-3 text-[12px] text-mid hover:text-hi" aria-label="Random tag">
            ↻
          </button>
        </div>
      </div>
      <p className="-mt-2 text-[12px] text-mid">Friends add you with this. The tag is 4 letters or numbers; leave it empty for a random one.</p>
      {error && <div className="text-[13px] text-[#ff8fa3]">{error}</div>}
      <button type="submit" disabled={busy || !name.trim()} className="rounded-xl bg-hi py-3 text-[14px] text-ink disabled:opacity-40">
        {busy ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}
