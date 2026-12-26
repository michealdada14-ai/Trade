"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const STALE = 10 * 60_000;
/** Never throws away something half typed, or closes an open menu. */
const busy = () => document.querySelector("dialog[open]") !== null || [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input:not([type=hidden]):not([type=range]), textarea")].some((i) => i.value !== i.defaultValue || i === document.activeElement);

/** When you come back to an open page, loads the newest version of the site, or just newer prices if it's been a while. */
export function KeepFresh({ version }: { version: string }) {
  const router = useRouter();
  useEffect(() => {
    let left = Date.now();
    const back = async () => {
      if (document.visibilityState === "hidden") { left = Date.now(); return; }
      const away = Date.now() - left;
      const live = await fetch("/version", { cache: "no-store" }).then((r) => r.json() as Promise<{ version?: string }>).then((r) => r.version, () => undefined);
      if (busy()) return;
      if (live && live !== version && sessionStorage.getItem("longview:reloaded") !== live) {
        sessionStorage.setItem("longview:reloaded", live); // once for each version, so it can never loop
        location.reload();
      } else if (away > STALE) router.refresh();
    };
    const restored = (e: PageTransitionEvent) => { if (e.persisted) void back(); };
    const seen = () => void back();
    document.addEventListener("visibilitychange", seen);
    addEventListener("pageshow", restored);
    return () => { document.removeEventListener("visibilitychange", seen); removeEventListener("pageshow", restored); };
  }, [router, version]);
  return null;
}
