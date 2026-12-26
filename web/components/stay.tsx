"use client";

import { useEffect, useState } from "react";
import { AWAY, AWAY_SECONDS, loginFor } from "@/lib/auth/lock";
import { read, write } from "@/lib/browser-store";
import { keepDraft, restoreDraft } from "@/lib/drafts";
import { Lotus } from "./lotus";

const RENEW = 20_000;
/** Never reloads over something half typed, or closes an open menu. */
const busy = () => document.querySelector("dialog[open]") !== null || [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input:not([type=hidden]):not([type=range]), textarea")].some((i) => i.value !== i.defaultValue || i === document.activeElement);

/** Keeps you logged in while the site is in front of you, covers it when it isn't, and locks it once you've been away too long. */
export function Stay({ version }: { version: string }) {
  const [note, setNote] = useState("");
  useEffect(() => {
    const cover = document.documentElement.dataset;
    const app = (navigator as { standalone?: boolean }).standalone === true || matchMedia("(display-mode: standalone)").matches;
    const setAway = (value: string, age: number) => { document.cookie = `${AWAY}=${value};path=/;max-age=${age};samesite=lax${location.protocol === "https:" ? ";secure" : ""}`; };
    let [locked, renewed, call] = [false, 0, new AbortController()];

    const lock = () => {
      if (locked) return;
      locked = true;
      cover.covered = "";
      keepDraft();
      const go = () => location.replace(loginFor(location.pathname + location.search)); // opening the login page is what logs you out
      if (navigator.onLine) return go();
      setNote("Locked. Waiting for a connection.");
      addEventListener("online", go, { once: true });
    };
    const leave = () => {
      if (locked) return;
      cover.covered = "";
      call.abort();
      write("active", String(Date.now()));
      setAway(app ? "0" : String(Date.now() + AWAY_SECONDS * 1000), 600);
    };
    /** "active" is shared between tabs, so using the site in another one doesn't count as leaving. */
    const here = async (back: boolean) => {
      if (locked || document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - Number(read("active") ?? now) > AWAY_SECONDS * 1000) return lock();
      write("active", String(now));
      setAway("", 0);
      delete cover.covered;
      if (!back && now - renewed < RENEW) return;
      renewed = now;
      call = new AbortController();
      const answer = await fetch("/stay", { method: "POST", redirect: "manual", signal: call.signal }).catch(() => null);
      if (!answer) { renewed = 0; return; } // no signal, so it tries again in a few seconds
      if (answer.type === "opaqueredirect" || answer.status === 401) return lock();
      const live = await answer.json().then((r: { version?: string }) => r.version, () => undefined);
      if (!back || !live || live === version || busy() || sessionStorage.getItem("longview:reloaded") === live) return;
      sessionStorage.setItem("longview:reloaded", live); // once for each version, so it can never loop
      location.reload();
    };

    write("active", String(Date.now())); // the server has just let this page through
    const stopRestoring = restoreDraft();
    const change = () => (document.visibilityState === "hidden" ? leave() : void here(true));
    const shown = (e: PageTransitionEvent) => { if (e.persisted) void here(true); };
    const touched = () => void here(false); // in case the phone never says the page is back
    void here(false);
    const timer = setInterval(touched, 5000);
    document.addEventListener("visibilitychange", change);
    addEventListener("pagehide", leave);
    addEventListener("pageshow", shown);
    addEventListener("focus", touched);
    return () => {
      clearInterval(timer);
      stopRestoring();
      document.removeEventListener("visibilitychange", change);
      removeEventListener("pagehide", leave);
      removeEventListener("pageshow", shown);
      removeEventListener("focus", touched);
    };
  }, [version]);
  return <div className="cover"><Lotus size={96} /><p role="status" className="text-soft empty:hidden">{note}</p></div>;
}
