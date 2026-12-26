"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { read, subscribe, write } from "@/lib/browser-store";

export function CookieNotice() {
  const seen = useSyncExternalStore(subscribe, () => read("cookie-notice"), () => "seen");
  if (seen) return null;
  return (
    <aside aria-label="Cookies" className="fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-xl flex-wrap items-center gap-x-4 gap-y-3 border border-line bg-raised p-4 shadow-xl">
      <p className="min-w-0 flex-1 basis-60 text-sm">One cookie keeps you logged in. There&apos;s no tracking or advertising. <Link href="/privacy" className="underline underline-offset-4">Privacy</Link></p>
      <button type="button" className="button" onClick={() => write("cookie-notice", "seen")}>OK</button>
    </aside>
  );
}
