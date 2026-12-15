"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Avatar } from "@/components/ui/Person";
import { IconFriends, IconMap, IconNow, IconWeek } from "@/components/ui/icons";
import { useApp } from "@/lib/store/context";

const TABS = [
  { href: "/app", label: "Now", icon: IconNow },
  { href: "/app/week", label: "Week", icon: IconWeek },
  { href: "/app/map", label: "Map", icon: IconMap },
  { href: "/app/friends", label: "Friends", icon: IconFriends },
] as const;

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`font-mono text-[13px] tracking-tight ${className}`}>
      <span className="text-mid">where is </span>
      <span className="text-hi">java guru</span>
      <span className="text-accent">?</span>
    </span>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { phase, data, store } = useApp();
  const router = useRouter();
  const path = usePathname();

  useEffect(() => {
    if (phase === "signed-out") router.replace("/login");
    else if (phase === "ready" && !data.me) router.replace("/onboarding");
  }, [phase, data.me, router]);

  const ready = phase === "ready" && !!data.me;
  const pending = data.requests.filter((r) => r.direction === "in").length;
  const active = (href: string) => (href === "/app" ? path === "/app" : path.startsWith(href));

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-line bg-ink/85 px-4 backdrop-blur-md">
        <Link href="/app" aria-label="Home">
          <Wordmark />
        </Link>
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {TABS.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              className={`relative rounded-lg px-3 py-1.5 text-[13px] transition-colors ${
                active(t.href) ? "bg-plate-2 text-hi" : "text-mid hover:text-hi"
              }`}
            >
              {t.label}
              {t.href === "/app/friends" && pending > 0 && (
                <span className="absolute -top-0.5 -right-0.5 size-1.5 rounded-full bg-accent" />
              )}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          {store.mode === "demo" && (
            <span className="rounded-full border border-line-2 px-2 py-0.5 font-mono text-[10px] text-mid uppercase">demo</span>
          )}
          {data.me && (
            <Link href="/app/me" aria-label="You" className="rounded-full">
              <Avatar person={{ ...data.me, isMe: true }} size={30} />
            </Link>
          )}
        </div>
      </header>

      <main className="flex-1 px-4 pt-4 pb-28 md:pb-12">
        {!ready && (
          <div className="mt-24 flex flex-col items-center gap-3 text-mid">
            <div className="h-px w-40 overflow-hidden bg-line">
              <div className="h-px w-1/3 animate-[rise_1s_ease-in-out_infinite_alternate] bg-dim" />
            </div>
            <span className="font-mono text-[11px]">loading</span>
          </div>
        )}
        {/* Always rendered so the route prerenders; shown once data is in. */}
        <div className={ready ? "contents" : "hidden"}>{children}</div>
      </main>

      <nav
        className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-ink/90 backdrop-blur-md md:hidden"
        aria-label="Main"
      >
        <div className="mx-auto grid max-w-md grid-cols-4">
          {TABS.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={`relative flex flex-col items-center gap-1 py-2.5 text-[10.5px] transition-colors ${
                active(href) ? "text-hi" : "text-mid"
              }`}
            >
              <Icon />
              {label}
              {href === "/app/friends" && pending > 0 && (
                <span className="absolute top-2 left-[calc(50%+8px)] size-1.5 rounded-full bg-accent" />
              )}
              {active(href) && <span className="absolute top-0 h-px w-8 bg-hi" />}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}

/** "All" plus your groups; filters Now, Week and Map together. */
export function GroupChips() {
  const { data, groupId, setGroupId } = useApp();
  if (data.groups.length === 0) return null;
  const chip = (id: string | null, label: string) => (
    <button
      key={id ?? "all"}
      type="button"
      onClick={() => setGroupId(id)}
      className={`shrink-0 rounded-full border px-3 py-1 text-[12px] transition-colors ${
        groupId === id ? "border-hi text-hi" : "border-line-2 text-mid hover:text-hi"
      }`}
    >
      {label}
    </button>
  );
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
      {chip(null, "Everyone")}
      {data.groups.map((g) => chip(g.id, g.name))}
    </div>
  );
}
