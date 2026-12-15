import { z } from "zod";
import { fetchKayaTimetable, KayaError } from "@/lib/timetable/kaya-fetch";

export const maxDuration = 30;

const Body = z.object({
  username: z.string().trim().min(4).max(32),
  password: z.string().min(1).max(128),
});

// Best-effort brake per server instance: a few imports a minute per address.
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > 5;
}

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip)) return json({ error: "Too many tries. Wait a minute." }, 429);

  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await request.json());
  } catch {
    return json({ error: "Send your Kaya username and password." }, 400);
  }

  try {
    const { term, slots } = await fetchKayaTimetable(body.username, body.password);
    return json({ term, slots });
  } catch (e) {
    if (e instanceof KayaError) {
      const status = e.code === "credentials" ? 401 : e.code === "no-timetable" ? 422 : 502;
      return json({ error: e.message, code: e.code }, status);
    }
    return json({ error: "Import failed. Try the screenshot route instead." }, 500);
  }
}
