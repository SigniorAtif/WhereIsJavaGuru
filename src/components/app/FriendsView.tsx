"use client";

import { useState } from "react";
import { IconCopy, IconShare } from "@/components/ui/icons";
import { Avatar, Handle } from "@/components/ui/Person";
import { formatHandle, parseHandle } from "@/lib/handle";
import { statusText } from "@/lib/status-text";
import { useApp } from "@/lib/store/context";
import type { Group } from "@/lib/store/types";

function MyId() {
  const { data } = useApp();
  const [copied, setCopied] = useState(false);
  if (!data.me) return null;
  const handle = formatHandle(data.me);
  const share = async () => {
    const text = `Add me on Where Is Java Guru: ${handle}`;
    if (navigator.share) await navigator.share({ text, url: window.location.origin }).catch(() => undefined);
    else {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    }
  };
  return (
    <section className="rounded-2xl border border-line bg-plate p-4">
      <div className="text-[12px] text-mid">Your ID</div>
      <div className="mt-1 flex items-center justify-between gap-3">
        <Handle name={data.me.name} tag={data.me.tag} className="truncate text-[24px] tracking-tight" />
        <div className="flex gap-1.5">
          <button
            type="button"
            aria-label="Copy ID"
            onClick={async () => {
              await navigator.clipboard.writeText(handle);
              setCopied(true);
              setTimeout(() => setCopied(false), 1600);
            }}
            className="grid size-9 place-items-center rounded-xl border border-line-2 text-dim hover:text-hi"
          >
            <IconCopy />
          </button>
          <button type="button" aria-label="Share ID" onClick={share} className="grid size-9 place-items-center rounded-xl border border-line-2 text-dim hover:text-hi">
            <IconShare />
          </button>
        </div>
      </div>
      <div className="mt-1 h-4 font-mono text-[11px] text-free">{copied ? "copied" : ""}</div>
    </section>
  );
}

function AddFriend() {
  const { store, reload } = useApp();
  const [value, setValue] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const parsed = parseHandle(value);
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!parsed) return setMsg({ ok: false, text: "IDs look like Name#TAG, e.g. Java Guru#OOPJ." });
        setBusy(true);
        setMsg(null);
        try {
          const r = await store.sendRequest(parsed.name, parsed.tag);
          setMsg({
            ok: true,
            text: r === "accepted" ? `You and ${parsed.name} are now friends.` : r === "already-friends" ? "Already friends." : `Request sent to ${formatHandle(parsed)}.`,
          });
          setValue("");
          await reload();
        } catch (err) {
          setMsg({ ok: false, text: err instanceof Error ? err.message : "Could not send." });
        } finally {
          setBusy(false);
        }
      }}
    >
      <label htmlFor="add" className="text-[12px] text-mid">
        Add a friend by ID
      </label>
      <div className="flex gap-2">
        <input
          id="add"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Name#TAG"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-xl border border-line-2 bg-ink px-3.5 py-2.5 font-mono text-[14px] outline-none placeholder:text-mid focus:border-dim"
        />
        <button type="submit" disabled={busy || !value.trim()} className="rounded-xl bg-hi px-4 text-[13px] text-ink disabled:opacity-40">
          Add
        </button>
      </div>
      {msg && <div className={`text-[12.5px] ${msg.ok ? "text-free" : "text-[#ff8fa3]"}`}>{msg.text}</div>}
    </form>
  );
}

function Requests() {
  const { data, store, reload } = useApp();
  if (data.requests.length === 0) return null;
  return (
    <section>
      <h2 className="mb-1 px-1 text-[12px] text-mid">Requests</h2>
      <div className="divide-y divide-line rounded-2xl border border-line">
        {data.requests.map((r) => (
          <div key={r.id} className="flex items-center gap-3 px-3 py-2.5">
            <Avatar person={r.other} size={32} />
            <div className="min-w-0 flex-1">
              <Handle name={r.other.name} tag={r.other.tag} className="truncate text-[14px]" />
              <div className="text-[11.5px] text-mid">{r.direction === "in" ? "wants to add you" : "waiting for them"}</div>
            </div>
            {r.direction === "in" ? (
              <div className="flex gap-1.5">
                <button type="button" onClick={async () => (await store.respond(r.id, true), reload())} className="rounded-lg bg-hi px-3 py-1.5 text-[12px] text-ink">
                  Accept
                </button>
                <button type="button" onClick={async () => (await store.respond(r.id, false), reload())} className="rounded-lg border border-line-2 px-3 py-1.5 text-[12px] text-dim">
                  Decline
                </button>
              </div>
            ) : (
              <button type="button" onClick={async () => (await store.cancelRequest(r.id), reload())} className="text-[12px] text-mid hover:text-hi">
                Cancel
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function GroupEditor({ group, onDone }: { group?: Group; onDone: () => void }) {
  const { data, store, reload } = useApp();
  const [name, setName] = useState(group?.name ?? "");
  const [ids, setIds] = useState<Set<string>>(new Set(group?.memberIds ?? []));
  const toggle = (id: string) =>
    setIds((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line-2 p-3.5">
      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Group name, e.g. CS42 lot"
        maxLength={40}
        className="rounded-xl border border-line-2 bg-ink px-3.5 py-2.5 text-[14px] outline-none placeholder:text-mid focus:border-dim"
      />
      <div className="flex flex-wrap gap-1.5">
        {data.friends.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => toggle(f.id)}
            aria-pressed={ids.has(f.id)}
            className={`flex items-center gap-1.5 rounded-full border py-1 pr-3 pl-1 text-[12px] ${ids.has(f.id) ? "border-hi text-hi" : "border-line-2 text-mid"}`}
          >
            <Avatar person={f} size={20} />
            {f.name}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={!name.trim()}
          onClick={async () => {
            if (group) await store.updateGroup(group.id, { name, memberIds: [...ids] });
            else await store.createGroup(name, [...ids]);
            await reload();
            onDone();
          }}
          className="flex-1 rounded-xl bg-hi py-2.5 text-[13px] text-ink disabled:opacity-40"
        >
          {group ? "Save" : "Create group"}
        </button>
        {group && (
          <button
            type="button"
            onClick={async () => {
              await store.deleteGroup(group.id);
              await reload();
              onDone();
            }}
            className="rounded-xl border border-line-2 px-3 text-[13px] text-[#ff8fa3]"
          >
            Delete
          </button>
        )}
        <button type="button" onClick={onDone} className="rounded-xl border border-line-2 px-3 text-[13px] text-dim">
          Cancel
        </button>
      </div>
    </div>
  );
}

function Groups() {
  const { data } = useApp();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const names = new Map(data.friends.map((f) => [f.id, f.name]));
  return (
    <section>
      <div className="mb-1 flex items-baseline justify-between px-1">
        <h2 className="text-[12px] text-mid">Groups</h2>
        {editing === null && data.friends.length > 0 && (
          <button type="button" onClick={() => setEditing("new")} className="text-[12px] text-hi">
            New group
          </button>
        )}
      </div>
      <div className="flex flex-col gap-2">
        {editing === "new" && <GroupEditor onDone={() => setEditing(null)} />}
        {data.groups.map((g) =>
          editing === g.id ? (
            <GroupEditor key={g.id} group={g} onDone={() => setEditing(null)} />
          ) : (
            <button key={g.id} type="button" onClick={() => setEditing(g.id)} className="rounded-2xl border border-line px-3.5 py-3 text-left hover:bg-plate">
              <div className="text-[14px]">{g.name}</div>
              <div className="mt-0.5 truncate text-[12px] text-mid">
                {g.memberIds.map((id) => names.get(id)).filter(Boolean).join(", ") || "no one yet"}
              </div>
            </button>
          ),
        )}
        {data.groups.length === 0 && editing === null && (
          <p className="px-1 text-[12.5px] text-mid">Groups filter Now, Week and Map to just those friends.</p>
        )}
      </div>
    </section>
  );
}

function FriendList() {
  const { people, statusOf, store, reload } = useApp();
  const [confirm, setConfirm] = useState<string | null>(null);
  const friends = people.filter((p) => !p.isMe);
  if (friends.length === 0) return null;
  return (
    <section>
      <h2 className="mb-1 px-1 text-[12px] text-mid">
        Friends <span className="font-mono">{friends.length}</span>
      </h2>
      <div className="divide-y divide-line rounded-2xl border border-line">
        {friends.map((p) => (
          <div key={p.id} className="flex items-center gap-3 px-3 py-2.5">
            <Avatar person={p} size={32} />
            <div className="min-w-0 flex-1">
              <Handle name={p.name} tag={p.tag} className="truncate text-[14px]" />
              <div className="truncate font-mono text-[11px] text-mid">{statusText(statusOf(p)).head}</div>
            </div>
            {confirm === p.id ? (
              <div className="flex gap-2 text-[12px]">
                <button
                  type="button"
                  onClick={async () => {
                    await store.removeFriend(p.id);
                    setConfirm(null);
                    await reload();
                  }}
                  className="text-[#ff8fa3]"
                >
                  Remove
                </button>
                <button type="button" onClick={() => setConfirm(null)} className="text-mid">
                  Keep
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirm(p.id)} aria-label={`Remove ${p.name}`} className="px-1 text-mid hover:text-hi">
                ···
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

export default function FriendsView() {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <MyId />
      <AddFriend />
      <Requests />
      <Groups />
      <FriendList />
    </div>
  );
}
