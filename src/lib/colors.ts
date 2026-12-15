// Index 0 is the signal colour, kept for "you". Friends use 1..7.
export const PALETTE = ["#f2d35b", "#7cc4ff", "#ff8fa3", "#9be38a", "#c9a4ff", "#ffb86b", "#6ee7d8", "#ff9df0"] as const;

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function colorOf(p: { id: string; color: number; isMe?: boolean }): string {
  if (p.isMe) return PALETTE[0];
  const i = p.color >= 1 && p.color <= 7 ? p.color : 1 + (hash(p.id) % 7);
  return PALETTE[i];
}
