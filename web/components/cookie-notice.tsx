"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { read, subscribe, write } from "@/lib/browser-store";

export function CookieNotice() {
  const seen = useSyncExternalStore(subscribe, () => read("cookie-notice"), () => "seen");
  if (seen) return null;
  return (
    <aside aria-label="Cookies" className="cookies fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-xl flex-wrap items-center gap-x-4 gap-y-3 rounded-3xl border border-line bg-raised p-4 shadow-2xl shadow-black/60">
      <p className="min-w-0 flex-1 basis-60 text-sm">Cookies here only handle logging in. There&apos;s no tracking or advertising. <Link href="/privacy" className="link">Privacy</Link></p>
      <button type="button" className="button" onClick={() => write("cookie-notice", "seen")}>OK</button>
    </aside>
  );
}
