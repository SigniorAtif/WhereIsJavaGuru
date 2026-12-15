// Demo backend: everything lives in this browser's localStorage. Used when no
// Supabase project is configured, so the app runs end to end with made-up
// friends. Nothing here leaves the device.
import { cleanName, cleanTag, validateName, validateTag } from "../handle";
import type { Timetable } from "../timetable/types";
import { DEMO_DIRECTORY, DEMO_FRIENDS, DEMO_INCOMING, demoTimetable, type DemoPerson } from "./demo-seed";
import { StoreError, type Friend, type FriendRequest, type Group, type Profile, type SendResult, type Snapshot, type Store } from "./types";

const KEY = "wijg:demo:v1";
const SESSION = "wijg:demo:session";

interface State {
  me: Profile | null;
  timetable: Timetable | null;
  friendIds: string[];
  requests: { id: string; direction: "in" | "out"; otherId: string; createdAt: string }[];
  groups: Group[];
}

const fresh = (): State => ({
  me: null,
  timetable: null,
  friendIds: DEMO_FRIENDS.map((f) => f.id),
  requests: [{ id: "r-meera", direction: "in", otherId: DEMO_INCOMING.id, createdAt: new Date().toISOString() }],
  groups: [{ id: "g-cs42", name: "CS42 lot", ownerId: "me", memberIds: ["d-javaguru", "d-aarav", "d-rohan"] }],
});

const person = (id: string): DemoPerson | undefined => DEMO_DIRECTORY.find((p) => p.id === id);
const asProfile = ({ id, name, tag, color }: DemoPerson): Profile => ({ id, name, tag, color });
const uid = () => Math.random().toString(36).slice(2, 10);

export function createLocalStore(): Store {
  const authListeners = new Set<(id: string | null) => void>();
  const remoteListeners = new Set<() => void>();

  const read = (): State => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw) as State;
    } catch {}
    return fresh();
  };
  const write = (s: State) => localStorage.setItem(KEY, JSON.stringify(s));
  const update = (fn: (s: State) => void) => {
    const s = read();
    fn(s);
    write(s);
  };
  const sessionId = () => (typeof localStorage === "undefined" ? null : localStorage.getItem(SESSION));
  const emitAuth = () => authListeners.forEach((cb) => cb(sessionId()));

  return {
    mode: "demo",

    async session() {
      return sessionId();
    },
    async signUp(email, password) {
      if (!/.+@.+\..+/.test(email)) throw new StoreError("Enter a valid email.", "auth");
      if (password.length < 8) throw new StoreError("Use at least 8 characters.", "auth");
      localStorage.setItem(SESSION, "me");
      write(fresh());
      emitAuth();
    },
    async signIn(email, password) {
      if (!email || !password) throw new StoreError("Enter your email and password.", "auth");
      localStorage.setItem(SESSION, "me");
      emitAuth();
    },
    async signOut() {
      localStorage.removeItem(SESSION);
      emitAuth();
    },
    onAuthChange(cb) {
      authListeners.add(cb);
      return () => authListeners.delete(cb);
    },

    async load(): Promise<Snapshot> {
      const s = read();
      const friends: Friend[] = s.friendIds
        .map(person)
        .filter((p): p is DemoPerson => !!p)
        .map((p) => ({ ...asProfile(p), timetable: demoTimetable(p.seed, p.section) }));
      const requests: FriendRequest[] = s.requests.flatMap((r) => {
        const p = person(r.otherId);
        return p ? [{ id: r.id, direction: r.direction, other: asProfile(p), createdAt: r.createdAt }] : [];
      });
      return { me: s.me, timetable: s.timetable, friends, requests, groups: s.groups };
    },

    async claimHandle(name, tag) {
      const n = cleanName(name);
      const t = cleanTag(tag);
      const bad = validateName(n) ?? validateTag(t);
      if (bad) throw new StoreError(bad, "invalid");
      if (DEMO_DIRECTORY.some((p) => p.name.toLowerCase() === n.toLowerCase() && p.tag === t))
        throw new StoreError(`${n}#${t} is taken. Try another tag.`, "taken");
      const me: Profile = { id: "me", name: n, tag: t, color: read().me?.color ?? 0 };
      update((s) => void (s.me = me));
      return me;
    },
    async setColor(color) {
      update((s) => void (s.me && (s.me.color = color)));
    },
    async saveTimetable(t) {
      update((s) => void (s.timetable = t));
    },

    async sendRequest(name, tag): Promise<SendResult> {
      const s = read();
      const target = DEMO_DIRECTORY.find((p) => p.name.toLowerCase() === cleanName(name).toLowerCase() && p.tag === cleanTag(tag));
      if (s.me && s.me.name.toLowerCase() === cleanName(name).toLowerCase() && s.me.tag === cleanTag(tag))
        throw new StoreError("That's you.", "self");
      if (!target) throw new StoreError(`No one called ${cleanName(name)}#${cleanTag(tag)}. Check the tag.`, "not-found");
      if (s.friendIds.includes(target.id)) return "already-friends";
      const incoming = s.requests.find((r) => r.otherId === target.id && r.direction === "in");
      if (incoming) {
        update((st) => {
          st.requests = st.requests.filter((r) => r.id !== incoming.id);
          st.friendIds.push(target.id);
        });
        return "accepted";
      }
      if (!s.requests.some((r) => r.otherId === target.id)) {
        const id = `r-${uid()}`;
        update((st) => void st.requests.push({ id, direction: "out", otherId: target.id, createdAt: new Date().toISOString() }));
        // Demo people say yes after a moment.
        setTimeout(() => {
          update((st) => {
            if (!st.requests.some((r) => r.id === id)) return;
            st.requests = st.requests.filter((r) => r.id !== id);
            if (!st.friendIds.includes(target.id)) st.friendIds.push(target.id);
          });
          remoteListeners.forEach((cb) => cb());
        }, 3500);
      }
      return "sent";
    },
    async respond(requestId, accept) {
      update((s) => {
        const r = s.requests.find((x) => x.id === requestId);
        s.requests = s.requests.filter((x) => x.id !== requestId);
        if (r && accept && !s.friendIds.includes(r.otherId)) s.friendIds.push(r.otherId);
      });
    },
    async cancelRequest(requestId) {
      update((s) => void (s.requests = s.requests.filter((x) => x.id !== requestId)));
    },
    async removeFriend(friendId) {
      update((s) => {
        s.friendIds = s.friendIds.filter((id) => id !== friendId);
        s.groups.forEach((g) => (g.memberIds = g.memberIds.filter((id) => id !== friendId)));
      });
    },

    async createGroup(name, memberIds) {
      const g: Group = { id: `g-${uid()}`, name: name.trim().slice(0, 40) || "Group", ownerId: "me", memberIds };
      update((s) => void s.groups.push(g));
      return g;
    },
    async updateGroup(id, patch) {
      update((s) => {
        const g = s.groups.find((x) => x.id === id);
        if (!g) return;
        if (patch.name !== undefined) g.name = patch.name.trim().slice(0, 40) || g.name;
        if (patch.memberIds) g.memberIds = patch.memberIds;
      });
    },
    async deleteGroup(id) {
      update((s) => void (s.groups = s.groups.filter((g) => g.id !== id)));
    },

    onRemoteChange(cb) {
      remoteListeners.add(cb);
      return () => remoteListeners.delete(cb);
    },
  };
}
