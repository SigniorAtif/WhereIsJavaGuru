"use client";

// Google Identity Services' own button. It returns an ID token in the page, which
// the store exchanges with Supabase, so no redirect through the Supabase domain.
import { useEffect, useRef } from "react";
import { KIIT_DOMAIN } from "@/lib/kiit";
import type { GoogleCredential } from "@/lib/store/types";

interface Gis {
  accounts: {
    id: {
      initialize(options: Record<string, unknown>): void;
      renderButton(parent: HTMLElement, options: Record<string, unknown>): void;
    };
  };
}

declare global {
  interface Window {
    google?: Gis;
  }
}

let loading: Promise<Gis> | null = null;
function loadGis(): Promise<Gis> {
  if (window.google?.accounts?.id) return Promise.resolve(window.google);
  loading ??= new Promise<Gis>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => (window.google ? resolve(window.google) : reject(new Error("Couldn't load Google sign-in.")));
    s.onerror = () => {
      loading = null;
      reject(new Error("Couldn't load Google sign-in. Check your connection."));
    };
    document.head.appendChild(s);
  });
  return loading;
}

/** Google gets the SHA-256 of the nonce; Supabase gets the raw value and compares. */
async function makeNonce() {
  const raw = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24))));
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  const hashed = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return { raw, hashed };
}

export default function GoogleButton({
  clientId,
  onCredential,
  onError,
}: {
  clientId: string;
  onCredential: (c: GoogleCredential) => void;
  onError: (message: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const handlers = useRef({ onCredential, onError });
  useEffect(() => {
    handlers.current = { onCredential, onError };
  });

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const [gis, nonce] = await Promise.all([loadGis(), makeNonce()]);
        const el = host.current;
        if (!live || !el) return;
        gis.accounts.id.initialize({
          client_id: clientId,
          nonce: nonce.hashed,
          // Narrows Google's account list; the database hook is what enforces it.
          hd: KIIT_DOMAIN,
          callback: (r: { credential?: string }) =>
            r.credential
              ? handlers.current.onCredential({ token: r.credential, nonce: nonce.raw })
              : handlers.current.onError("Google didn't return an account. Try again."),
        });
        gis.accounts.id.renderButton(el, {
          type: "standard",
          theme: "filled_black",
          size: "large",
          shape: "pill",
          text: "continue_with",
          logo_alignment: "left",
          width: Math.max(200, Math.min(400, Math.floor(el.clientWidth))),
        });
      } catch (e) {
        if (live) handlers.current.onError(e instanceof Error ? e.message : "Couldn't load Google sign-in.");
      }
    })();
    return () => {
      live = false;
    };
  }, [clientId]);

  // The page is color-scheme: dark; a light iframe inside it gets an opaque white
  // backdrop unless its container is light too.
  return <div ref={host} className="flex min-h-11 w-full justify-center [color-scheme:light]" />;
}
