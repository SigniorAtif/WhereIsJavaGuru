"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { statusAt, weekTimeOf, type Status, type WeekTime } from "../timetable/status";
import type { Slot } from "../timetable/types";
import { createLocalStore } from "./local";
import { createSupabaseStore } from "./supabase";
import type { Friend, Profile, Snapshot, Store } from "./types";

let storeSingleton: Store | null = null;
export function getStore(): Store {
  if (storeSingleton) return storeSingleton;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  storeSingleton = url && key ? createSupabaseStore(url, key) : createLocalStore();
  return storeSingleton;
}

/** Me and my friends, flattened for views that treat everyone alike. */
export interface Person extends Profile {
  isMe: boolean;
  slots: Slot[];
  hasTimetable: boolean;
}

type Phase = "loading" | "signed-out" | "ready";

interface AppCtx {
  store: Store;
  phase: Phase;
  data: Snapshot;
  people: Person[];
  /** Refetch everything. */
  reload: () => Promise<void>;
  /** The moment the views show: now, or a scrubbed time. Null before mount. */
  at: WeekTime | null;
  scrubbed: boolean;
  scrubTo: (t: WeekTime | null) => void;
  statusOf: (p: Person) => Status;
  /** Group chosen in the filter chips; null = all friends. */
  groupId: string | null;
  setGroupId: (id: string | null) => void;
  /** People the current filter shows (me always included). */
  visible: Person[];
}

const EMPTY: Snapshot = { email: null, me: null, timetable: null, friends: [], requests: [], groups: [] };
const Ctx = createContext<AppCtx | null>(null);

function useClock(): WeekTime | null {
  const [now, setNow] = useState<WeekTime | null>(null);
  useEffect(() => {
    const tick = () => setNow(weekTimeOf(new Date()));
    tick();
    const id = setInterval(tick, 20_000);
    const onVis = () => document.visibilityState === "visible" && tick();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);
  return now;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [store] = useState(getStore);
  const [phase, setPhase] = useState<Phase>("loading");
  const [data, setData] = useState<Snapshot>(EMPTY);
  const [scrub, setScrub] = useState<WeekTime | null>(null);
  const [groupId, setGroupId] = useState<string | null>(null);
  const now = useClock();
  const loading = useRef<Promise<void> | null>(null);

  const reload = useCallback(async () => {
    if (loading.current) return loading.current;
    loading.current = (async () => {
      try {
        const id = await store.session();
        if (!id) {
          setData(EMPTY);
          setPhase("signed-out");
          return;
        }
        setData(await store.load());
        setPhase("ready");
      } finally {
        loading.current = null;
      }
    })();
    return loading.current;
  }, [store]);

  useEffect(() => {
    void reload();
    const offAuth = store.onAuthChange(() => void reload());
    const offRemote = store.onRemoteChange?.(() => void reload());
    const onFocus = () => void reload();
    window.addEventListener("focus", onFocus);
    return () => {
      offAuth();
      offRemote?.();
      window.removeEventListener("focus", onFocus);
    };
  }, [store, reload]);

  const people = useMemo<Person[]>(() => {
    const out: Person[] = [];
    if (data.me)
      out.push({ ...data.me, isMe: true, slots: data.timetable?.slots ?? [], hasTimetable: !!data.timetable?.slots.length });
    for (const f of data.friends as Friend[])
      out.push({ ...f, isMe: false, slots: f.timetable?.slots ?? [], hasTimetable: !!f.timetable?.slots.length });
    return out;
  }, [data]);

  const visible = useMemo(() => {
    const g = groupId ? data.groups.find((x) => x.id === groupId) : null;
    if (!g) return people;
    const ids = new Set(g.memberIds);
    return people.filter((p) => p.isMe || ids.has(p.id));
  }, [people, groupId, data.groups]);

  const at = scrub ?? now;
  const statusOf = useCallback((p: Person): Status => (at ? statusAt(p.slots, at) : { kind: "unknown" }), [at]);

  const value = useMemo<AppCtx>(
    () => ({ store, phase, data, people, reload, at, scrubbed: !!scrub, scrubTo: setScrub, statusOf, groupId, setGroupId, visible }),
    [store, phase, data, people, reload, at, scrub, statusOf, groupId, visible],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp outside AppProvider");
  return v;
}
