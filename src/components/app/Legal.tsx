import Link from "next/link";
import type { ReactNode } from "react";
import { Wordmark } from "@/components/app/Shell";

export const LEGAL_UPDATED = "15 December 2026";
export const CONTACT_URL = "https://github.com/SigniorAtif/WhereIsJavaGuru/issues";

export function LegalLinks({ className = "" }: { className?: string }) {
  return (
    <div className={`flex gap-4 text-[12px] text-mid ${className}`}>
      <Link href="/privacy" className="hover:text-hi">
        Privacy
      </Link>
      <Link href="/terms" className="hover:text-hi">
        Terms
      </Link>
    </div>
  );
}

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-2xl px-5 pt-6 pb-16">
      <Link href="/">
        <Wordmark />
      </Link>
      <h1 className="mt-12 text-[30px] leading-10 tracking-tight">{title}</h1>
      <p className="mt-1 font-mono text-[12px] text-mid">Last updated {LEGAL_UPDATED}</p>
      <div className="mt-8 flex flex-col gap-5 text-[14.5px] leading-7 text-dim [&_a]:text-hi [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mt-4 [&_h2]:text-[17px] [&_h2]:text-hi [&_li]:ml-5 [&_li]:list-disc [&_strong]:font-normal [&_strong]:text-hi">
        {children}
      </div>
      <LegalLinks className="mt-14" />
    </div>
  );
}
