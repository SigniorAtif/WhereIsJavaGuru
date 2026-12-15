import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { isKiitEmail, KIIT_DOMAIN } from "../kiit";
import { TimetableSchema, type Timetable } from "../timetable/types";
import {
  StoreError,
  type Friend,
  type FriendRequest,
  type Group,
  type Profile,
  type SendResult,
  type Snapshot,
  type Store,
} from "./types";

type Code = StoreError["code"];

interface ErrLike {
  message?: string;
  code?: string;
  name?: string;
  status?: number;
}

interface ProfileRow {
  id: string;
  name: string;
  tag: string;
  color: number;
}
interface TimetableRow {
  user_id: string;
  term: string | null;
  source: string;
  slots: unknown;
  updated_at: string;
}
interface FriendshipRow {
  id: string;
  requester: string;
  addressee: string;
  status: "pending" | "accepted";
  created_at: string;
}
interface GroupRow {
  id: string;
  owner: string;
  name: string;
  friend_group_members: { member: string }[] | null;
}

const toProfile = (r: ProfileRow): Profile => ({ id: r.id, name: r.name, tag: r.tag, color: r.color });

/** Turn any Supabase / Postgres / fetch failure into a StoreError. */
function toStoreError(e: unknown): StoreError {
  if (e instanceof StoreError) return e;
  const err = (e ?? {}) as ErrLike;
  const msg = err.message ?? "Something went wrong.";
  // RPCs raise P0001 with the code as the message.
  if (msg === "not-found" || msg === "taken" || msg === "self" || msg === "invalid" || msg === "auth") {
    const human: Record<string, string> = {
      "not-found": "No one with that handle.",
      taken: "That handle is taken.",
      self: "That's you.",
      invalid: "That doesn't look right.",
      auth: "Sign in first.",
    };
    return new StoreError(human[msg], msg);
  }
  if (msg === "kiit-only") return new StoreError(`Use your KIIT Google account (@${KIIT_DOMAIN}).`, "auth");
  if (
    err.name === "AuthRetryableFetchError" ||
    err.status === 0 ||
    /failed to fetch|networkerror|network request failed|load failed|fetch failed/i.test(msg)
  ) {
    return new StoreError("Can't reach the server. Check your connection.", "network");
  }
  let code: Code = "unknown";
  if (err.code === "23505") code = "taken";
  else if (err.code === "23514" || err.code === "22P02" || err.code === "23502") code = "invalid";
  else if (err.code === "42501" || err.code === "PGRST301" || /jwt/i.test(msg)) code = "auth";
  else if (err.name?.startsWith("Auth")) code = "auth";
  return new StoreError(msg, code);
}

/** Unwrap a Supabase `{ data, error }` result. */
function unwrap<T>(res: { data: T | null; error: unknown }): T {
  if (res.error) throw toStoreError(res.error);
  return res.data as T;
}

function parseTimetable(r: TimetableRow | undefined): Timetable | null {
  if (!r) return null;
  const parsed = TimetableSchema.safeParse({
    term: r.term ?? undefined,
    source: r.source,
    slots: r.slots,
    updatedAt: r.updated_at,
  });
  return parsed.success ? parsed.data : null;
}

export function createSupabaseStore(url: string, key: string): Store {
  const sb: SupabaseClient = createClient(url, key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" },
  });

  async function uid(): Promise<string> {
    const { data, error } = await sb.auth.getSession();
    if (error) throw toStoreError(error);
    const id = data.session?.user.id;
    if (!id) throw new StoreError("Sign in first.", "auth");
    return id;
  }

  async function wrap<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (e) {
      throw toStoreError(e);
    }
  }

  return {
    mode: "live",

    session: () =>
      wrap(async () => {
        const { data, error } = await sb.auth.getSession();
        if (error) throw error;
        return data.session?.user.id ?? null;
      }),

    // Google's own button signs the person in and hands over an ID token, so the
    // consent screen shows this site rather than the Supabase project's domain.
    signInWithGoogle: (credential) =>
      wrap(async () => {
        if (!credential) throw new StoreError("Google sign-in didn't finish. Try again.", "auth");
        const { error } = await sb.auth.signInWithIdToken({ provider: "google", token: credential.token, nonce: credential.nonce });
        if (error) throw new StoreError(error.message, toStoreError(error).code === "network" ? "network" : "auth");
      }),

    deleteAccount: () =>
      wrap(async () => {
        unwrap(await sb.rpc("delete_account"));
        // The server-side session went with the user; only clear this browser's copy.
        await sb.auth.signOut({ scope: "local" });
      }),

    signOut: () =>
      wrap(async () => {
        const { error } = await sb.auth.signOut();
        if (error) throw error;
      }),

    onAuthChange(cb) {
      const { data } = sb.auth.onAuthStateChange((_event, session) => cb(session?.user.id ?? null));
      return () => data.subscription.unsubscribe();
    },

    load: () =>
      wrap(async (): Promise<Snapshot> => {
        const me = await uid();
        const email = (await sb.auth.getSession()).data.session?.user.email ?? null;
        if (!isKiitEmail(email)) {
          await sb.auth.signOut();
          throw new StoreError(`Use your KIIT Google account (@${KIIT_DOMAIN}).`, "auth");
        }
        // RLS scopes every query: profiles = me + friends + pending, etc.
        const [profRes, ttRes, frRes, grRes] = await Promise.all([
          sb.from("profiles").select("id,name,tag,color"),
          sb.from("timetables").select("user_id,term,source,slots,updated_at"),
          sb.from("friendships").select("id,requester,addressee,status,created_at"),
          sb.from("friend_groups").select("id,owner,name,friend_group_members(member)"),
        ]);
        const profiles = new Map(unwrap<ProfileRow[]>(profRes).map((p) => [p.id, toProfile(p)]));
        const timetables = new Map(unwrap<TimetableRow[]>(ttRes).map((t) => [t.user_id, t]));
        const friendships = unwrap<FriendshipRow[]>(frRes);
        const groups = unwrap<GroupRow[]>(grRes);

        const friends: Friend[] = [];
        const requests: FriendRequest[] = [];
        const friendIds = new Set<string>();
        for (const f of friendships) {
          const otherId = f.requester === me ? f.addressee : f.requester;
          const other = profiles.get(otherId);
          if (!other) continue;
          if (f.status === "accepted") {
            friendIds.add(otherId);
            friends.push({ ...other, timetable: parseTimetable(timetables.get(otherId)) });
          } else {
            requests.push({
              id: f.id,
              direction: f.requester === me ? "out" : "in",
              other,
              createdAt: f.created_at,
            });
          }
        }
        friends.sort((a, b) => a.name.localeCompare(b.name));
        requests.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

        return {
          email,
          me: profiles.get(me) ?? null,
          timetable: parseTimetable(timetables.get(me)),
          friends,
          requests,
          groups: groups.map(
            (g): Group => ({
              id: g.id,
              name: g.name,
              ownerId: g.owner,
              // Drop people who are no longer friends.
              memberIds: (g.friend_group_members ?? []).map((m) => m.member).filter((id) => friendIds.has(id)),
            }),
          ),
        };
      }),

    claimHandle: (name, tag) =>
      wrap(async () => {
        const row = unwrap<ProfileRow>(await sb.rpc("claim_handle", { p_name: name, p_tag: tag }));
        return toProfile(row);
      }),

    setColor: (color) =>
      wrap(async () => {
        const me = await uid();
        unwrap(await sb.from("profiles").update({ color }).eq("id", me));
      }),

    saveTimetable: (t) =>
      wrap(async () => {
        const me = await uid();
        unwrap(
          await sb.from("timetables").upsert({
            user_id: me,
            term: t.term ?? null,
            source: t.source,
            slots: t.slots,
            updated_at: t.updatedAt,
          }),
        );
      }),

    sendRequest: (name, tag) =>
      wrap(async () => unwrap<SendResult>(await sb.rpc("send_friend_request", { p_name: name, p_tag: tag }))),

    respond: (requestId, accept) =>
      wrap(async () => {
        unwrap(await sb.rpc("respond_friend_request", { p_id: requestId, p_accept: accept }));
      }),

    cancelRequest: (requestId) =>
      wrap(async () => {
        const me = await uid();
        unwrap(await sb.from("friendships").delete().eq("id", requestId).eq("requester", me).eq("status", "pending"));
      }),

    removeFriend: (friendId) =>
      wrap(async () => {
        const me = await uid();
        // Drop them from my groups first (RLS limits this to my own groups).
        unwrap(await sb.from("friend_group_members").delete().eq("member", friendId));
        unwrap(
          await sb
            .from("friendships")
            .delete()
            .or(
              `and(requester.eq.${me},addressee.eq.${friendId}),and(requester.eq.${friendId},addressee.eq.${me})`,
            ),
        );
      }),

    createGroup: (name, memberIds) =>
      wrap(async () => {
        const me = await uid();
        const g = unwrap<{ id: string; owner: string; name: string }>(
          await sb.from("friend_groups").insert({ owner: me, name }).select("id,owner,name").single(),
        );
        const ids = [...new Set(memberIds)];
        if (ids.length) {
          const res = await sb.from("friend_group_members").insert(ids.map((member) => ({ group_id: g.id, member })));
          if (res.error) {
            await sb.from("friend_groups").delete().eq("id", g.id);
            throw res.error;
          }
        }
        return { id: g.id, name: g.name, ownerId: g.owner, memberIds: ids };
      }),

    updateGroup: (id, patch) =>
      wrap(async () => {
        if (patch.name !== undefined) {
          unwrap(await sb.from("friend_groups").update({ name: patch.name }).eq("id", id));
        }
        if (patch.memberIds) {
          const ids = [...new Set(patch.memberIds)];
          unwrap(await sb.from("friend_group_members").delete().eq("group_id", id));
          if (ids.length) {
            unwrap(await sb.from("friend_group_members").insert(ids.map((member) => ({ group_id: id, member }))));
          }
        }
      }),

    deleteGroup: (id) =>
      wrap(async () => {
        unwrap(await sb.from("friend_groups").delete().eq("id", id));
      }),

    onRemoteChange(cb) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const fire = () => {
        clearTimeout(timer);
        timer = setTimeout(cb, 300);
      };
      const channel = sb
        .channel(`remote-${Math.random().toString(36).slice(2)}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "friendships" }, fire)
        .on("postgres_changes", { event: "*", schema: "public", table: "timetables" }, fire)
        .subscribe();
      return () => {
        clearTimeout(timer);
        void sb.removeChannel(channel);
      };
    },
  };
}
