"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { HandleForm } from "@/components/app/HandleForm";
import { Avatar, Handle } from "@/components/ui/Person";
import { ImportPanel } from "@/components/timetable/ImportPanel";
import { useApp } from "@/lib/store/context";
import { forgetKaya, hasRememberedKaya } from "@/lib/vault";

export default function MeView() {
  const { data, store } = useApp();
  const router = useRouter();
  const [importing, setImporting] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [kayaSaved, setKayaSaved] = useState(hasRememberedKaya);
  if (!data.me) return null;
  const tt = data.timetable;

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <section className="flex items-center gap-4">
        <Avatar person={{ ...data.me, isMe: true }} size={56} />
        <div className="min-w-0">
          <Handle name={data.me.name} tag={data.me.tag} className="block truncate text-[22px] tracking-tight" />
          <button type="button" onClick={() => setRenaming((v) => !v)} className="text-[12px] text-mid hover:text-hi">
            {renaming ? "Cancel" : "Change name or tag"}
          </button>
        </div>
      </section>
      {renaming && <HandleForm initial={data.me} submitLabel="Save" onDone={() => setRenaming(false)} />}

      <section className="rounded-2xl border border-line bg-plate p-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[15px]">Timetable</h2>
          {tt && !importing && (
            <button type="button" onClick={() => setImporting(true)} className="text-[12px] text-hi">
              Re-import
            </button>
          )}
        </div>
        {tt && !importing ? (
          <div className="mt-2 font-mono text-[12px] leading-5 text-mid">
            {tt.term ?? "Timetable"} · {tt.slots.length} periods
            <br />
            from {tt.source === "kaya" ? "Kaya" : tt.source === "paste" ? "a screenshot" : tt.source} · {new Date(tt.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
          </div>
        ) : (
          <div className="mt-4">
            <ImportPanel
              onSaved={() => {
                setImporting(false);
                setKayaSaved(hasRememberedKaya());
              }}
            />
          </div>
        )}
      </section>

      <section className="flex flex-col gap-2 text-[13px]">
        {kayaSaved && (
          <button
            type="button"
            onClick={() => {
              forgetKaya();
              setKayaSaved(false);
            }}
            className="w-fit text-mid hover:text-hi"
          >
            Forget saved Kaya login on this device
          </button>
        )}
        {store.mode === "demo" && (
          <button
            type="button"
            onClick={() => {
              localStorage.removeItem("wijg:demo:v1");
              void store.signOut().then(() => router.replace("/"));
            }}
            className="w-fit text-mid hover:text-hi"
          >
            Reset the demo
          </button>
        )}
        <button
          type="button"
          onClick={async () => {
            await store.signOut();
            router.replace("/");
          }}
          className="mt-2 w-fit rounded-xl border border-line-2 px-4 py-2 text-dim hover:text-hi"
        >
          Sign out
        </button>
      </section>
    </div>
  );
}
