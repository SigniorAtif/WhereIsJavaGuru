// Server-only: signs in to Kaya with the student's own roll number and
// password, reads the published timetable off the dashboard, signs out.
// The credentials live in this function's memory for one request. They are
// never logged, stored or sent anywhere but kaya.cse.kiit.ac.in.
import { parseKayaDashboard, type KayaParse } from "./kaya";

const BASE = "https://kaya.cse.kiit.ac.in";
const UA = "Mozilla/5.0 (timetable import; +https://github.com/SigniorAtif/WhereIsJavaGuru)";

export class KayaError extends Error {
  constructor(
    message: string,
    readonly code: "credentials" | "unavailable" | "no-timetable" | "changed",
  ) {
    super(message);
  }
}

class Jar {
  private cookies = new Map<string, string>();
  take(res: Response) {
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(";");
      const i = pair.indexOf("=");
      if (i > 0) this.cookies.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
    }
  }
  get(name: string) {
    return this.cookies.get(name);
  }
  header() {
    return [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
  }
}

const csrfFrom = (html: string) => /name="csrfmiddlewaretoken"\s+value="([^"]+)"/.exec(html)?.[1];

async function call(jar: Jar, path: string, init: RequestInit = {}) {
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      ...init,
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
      headers: { "User-Agent": UA, Cookie: jar.header(), ...(init.headers ?? {}) },
    });
  } catch {
    throw new KayaError("Kaya is not responding right now. Try again in a minute, or use the screenshot route.", "unavailable");
  }
  jar.take(res);
  return res;
}

export async function fetchKayaTimetable(username: string, password: string): Promise<KayaParse> {
  const jar = new Jar();

  const loginPage = await call(jar, "/login/");
  const token = csrfFrom(await loginPage.text());
  if (!loginPage.ok || !token) throw new KayaError("Kaya's sign-in page has changed; this importer needs an update.", "changed");

  const login = await call(jar, "/login/", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Referer: `${BASE}/login/`,
      Origin: BASE,
    },
    body: new URLSearchParams({ csrfmiddlewaretoken: token, username, password }).toString(),
  });
  const next = login.headers.get("location") ?? "";
  if (login.status !== 302 || next.includes("/login")) {
    throw new KayaError("Kaya didn't accept that roll number and password.", "credentials");
  }

  try {
    const dash = await call(jar, "/dashboard/student/");
    if (dash.status !== 200) throw new KayaError("Signed in, but Kaya didn't show a student dashboard.", "changed");
    const html = await dash.text();
    const parsed = parseKayaDashboard(html);
    if (parsed.slots.length === 0) {
      throw new KayaError("Kaya shows no published timetable for you yet.", "no-timetable");
    }
    // Sign out so the session we opened doesn't linger.
    const logoutToken = csrfFrom(html);
    if (logoutToken)
      await call(jar, "/logout/", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", Referer: `${BASE}/dashboard/student/`, Origin: BASE },
        body: new URLSearchParams({ csrfmiddlewaretoken: logoutToken }).toString(),
      }).catch(() => undefined);
    return parsed;
  } catch (e) {
    if (e instanceof KayaError) throw e;
    throw new KayaError("Kaya is not responding right now. Try again in a minute.", "unavailable");
  }
}
