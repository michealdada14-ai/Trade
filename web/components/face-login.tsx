"use client";

import { browserSupportsWebAuthn, type PublicKeyCredentialRequestOptionsJSON, startAuthentication } from "@simplewebauthn/browser";
import { KeyRound, ScanFace } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

const FRESH = 4 * 60_000; // the question lasts five minutes
const never = () => () => {};

export function FaceLogin({ next, name, known, auto }: { next: string; name: string; known: boolean; auto: boolean }) {
  const able = useSyncExternalStore(never, browserSupportsWebAuthn, () => known);
  const kept = useRef<{ options: PublicKeyCredentialRequestOptionsJSON; at: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const load = useCallback(async () => {
    const answer = await fetch("/login/face/start", { method: "POST" });
    if (!answer.ok) throw new Error("No question");
    kept.current = { options: await answer.json(), at: Date.now() };
    return kept.current.options;
  }, []);
  const unlock = useCallback(async (asked: boolean) => {
    setBusy(true);
    setProblem("");
    const ready = kept.current;
    kept.current = null; // each question is good for one try
    try {
      const reply = await startAuthentication({ optionsJSON: ready && Date.now() - ready.at < FRESH ? ready.options : await load() });
      const answer = await fetch("/login/face", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(reply) });
      if (answer.ok) return location.replace(next);
      const { problem: why } = await answer.json().catch(() => ({}));
      setProblem(why === "old" ? "That login isn't in use any more. Log in with your password, then turn it on again in Settings." : "That didn't work. Try again, or use your password.");
    } catch (error) {
      const stopped = error instanceof Error && ["NotAllowedError", "AbortError"].includes(error.name);
      if (asked) setProblem(!stopped ? "That didn't work. Try again, or use your password." : known ? "That was cancelled or didn't match. Try again, or use your password." : "That didn't go through. If you haven't turned it on here yet, log in with your password and open Settings.");
    }
    setBusy(false);
    load().catch(() => {});
  }, [known, load, next]);
  /** Fetched before it's needed, because phones only open Face ID straight after a tap. */
  useEffect(() => {
    const prepare = async () => { if (document.visibilityState === "visible" && Date.now() - (kept.current?.at ?? 0) > FRESH) await load().catch(() => {}); };
    const shown = (e: PageTransitionEvent) => { if (e.persisted) { setBusy(false); void prepare(); } };
    // Tries once by itself, like a bank's app. If the phone wants a tap first, the button is there.
    void prepare().then(() => { if (auto && browserSupportsWebAuthn() && document.visibilityState === "visible") void unlock(false); });
    document.addEventListener("visibilitychange", prepare);
    addEventListener("pageshow", shown);
    return () => { document.removeEventListener("visibilitychange", prepare); removeEventListener("pageshow", shown); };
  }, [auto, load, unlock]);

  if (!able) return null;
  const Icon = name === "Face ID" ? ScanFace : KeyRound;
  return (
    <div>
      <button type="button" onClick={() => unlock(true)} disabled={busy} className={`${known ? "button" : "button-quiet"} w-full`}><Icon size={20} aria-hidden="true" />{busy ? "Checking" : `Log in with ${name}`}</button>
      <p role="status" className="mt-2 text-sm text-loss empty:hidden">{problem}</p>
      {!known && !problem && <p className="mt-2 text-sm text-soft">Turn this on in Settings once you&apos;re logged in.</p>}
    </div>
  );
}
