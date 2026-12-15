import type { Timetable } from "../timetable/types";

export interface Profile {
  id: string;
  name: string;
  tag: string;
  /** Palette index for this person's dot and lane, 0..7. */
  color: number;
}

export interface Friend extends Profile {
  timetable: Timetable | null;
}

export interface FriendRequest {
  id: string;
  direction: "in" | "out";
  /** The other person. */
  other: Profile;
  createdAt: string;
}

export interface Group {
  id: string;
  name: string;
  ownerId: string;
  /** Friend ids; the owner is implied. */
  memberIds: string[];
}

/** What Google's sign-in button returns, plus the unhashed nonce it was given. */
export interface GoogleCredential {
  token: string;
  nonce: string;
}

export interface Snapshot {
  /** The signed-in account's email, when the store has one. */
  email: string | null;
  me: Profile | null;
  timetable: Timetable | null;
  friends: Friend[];
  requests: FriendRequest[];
  groups: Group[];
}

export type SendResult = "sent" | "accepted" | "already-friends";

export class StoreError extends Error {
  constructor(
    message: string,
    readonly code:
      | "not-found"
      | "taken"
      | "self"
      | "invalid"
      | "auth"
      | "network"
      | "unknown" = "unknown",
  ) {
    super(message);
  }
}

/**
 * Everything the UI needs from a backend. Two implementations:
 * LocalStore (demo mode, localStorage, seeded friends) and SupabaseStore.
 */
export interface Store {
  readonly mode: "demo" | "live";

  /** Signed-in user id, or null. */
  session(): Promise<string | null>;
  /** Live: exchanges a Google ID token for a session (KIIT accounts only). Demo: signs in at once. */
  signInWithGoogle(credential?: GoogleCredential): Promise<void>;
  /** Deletes the account and everything attached to it, then signs out. */
  deleteAccount(): Promise<void>;
  signOut(): Promise<void>;
  /** Fires when the session changes (sign in/out, token refresh). */
  onAuthChange(cb: (userId: string | null) => void): () => void;

  /** All data for the signed-in user. */
  load(): Promise<Snapshot>;

  /** Create or rename the profile. Throws StoreError("taken") if name#tag is used. */
  claimHandle(name: string, tag: string): Promise<Profile>;
  setColor(color: number): Promise<void>;
  saveTimetable(t: Timetable): Promise<void>;

  /** Send a request to name#tag; accepts instead if they already asked you. */
  sendRequest(name: string, tag: string): Promise<SendResult>;
  respond(requestId: string, accept: boolean): Promise<void>;
  cancelRequest(requestId: string): Promise<void>;
  removeFriend(friendId: string): Promise<void>;

  createGroup(name: string, memberIds: string[]): Promise<Group>;
  updateGroup(id: string, patch: { name?: string; memberIds?: string[] }): Promise<void>;
  deleteGroup(id: string): Promise<void>;

  /** Fires when friends' data may have changed (realtime). Optional. */
  onRemoteChange?(cb: () => void): () => void;
}
