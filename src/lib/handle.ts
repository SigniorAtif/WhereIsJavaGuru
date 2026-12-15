// Handles look like Valorant Riot IDs: a display name plus a 4-character tag,
// shown as Name#TAG. The pair is unique; the name alone is not.

export const NAME_RE = /^[\p{L}\p{N} _.]{3,16}$/u;
export const TAG_RE = /^[A-Z0-9]{4}$/;
// No 0/O or 1/I, so a tag read aloud or off a screen is not mistyped.
const TAG_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function randomTag(rand: () => number = Math.random): string {
  let t = "";
  for (let i = 0; i < 4; i++) t += TAG_ALPHABET[Math.floor(rand() * TAG_ALPHABET.length)];
  return t;
}

export const cleanName = (name: string) => name.trim().replace(/\s+/g, " ");
export const cleanTag = (tag: string) => tag.trim().toUpperCase();

export function validateName(name: string): string | null {
  const n = cleanName(name);
  if (n.length < 3) return "At least 3 characters.";
  if (n.length > 16) return "At most 16 characters.";
  if (!NAME_RE.test(n)) return "Letters, numbers, spaces, _ and . only.";
  return null;
}

export function validateTag(tag: string): string | null {
  return TAG_RE.test(cleanTag(tag)) ? null : "Tag is 4 letters or numbers.";
}

/** "Java Guru#7K2Q" → { name, tag }; tolerant of spaces around #. */
export function parseHandle(input: string): { name: string; tag: string } | null {
  const m = /^\s*(.+?)\s*#\s*([A-Za-z0-9]{4})\s*$/.exec(input);
  if (!m) return null;
  const name = cleanName(m[1]);
  if (validateName(name)) return null;
  return { name, tag: cleanTag(m[2]) };
}

export const formatHandle = (p: { name: string; tag: string }) => `${p.name}#${p.tag}`;
