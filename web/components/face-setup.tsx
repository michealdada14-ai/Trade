"use client";

import { browserSupportsWebAuthn, platformAuthenticatorIsAvailable, type PublicKeyCredentialCreationOptionsJSON, startRegistration } from "@simplewebauthn/browser";
import { usePathname } from "next/navigation";
import { useActionState, useCallback, useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { finishFace, removeFace, startFace } from "@/lib/auth/face-actions";

const never = () => () => {};

type Options = PublicKeyCredentialCreationOptionsJSON;
const FRESH = 4 * 60_000; // what the site prepares lasts five minutes

/** Everything is prepared before the button appears, because phones only open Face ID straight after a tap. */
function useSetup(name: string, ready: boolean) {
  const [options, setOptions] = useState<Options | null>(null);
  const [said, say] = useState<{ text: string; bad?: boolean }>({ text: "" });
  const [step, setStep] = useState<"password" | "tap" | "done">(ready ? "tap" : "password");
  const [busy, run] = useTransition();

  const prepare = useCallback(async (password?: FormDataEntryValue | null) => {
    const answer = await startFace(password).catch(() => ({ error: "That didn't work. Reload the page and try again." }));
    if ("error" in answer) { setStep("password"); setOptions(null); return answer.error; }
    setOptions(answer.options);
    setStep("tap");
    return "";
  }, []);
  useEffect(() => {
    if (!ready || !browserSupportsWebAuthn()) return;
    void prepare(); // if it's been too long since the login, this falls back to asking for the password
    const again = setInterval(() => { if (document.visibilityState === "visible") void prepare(); }, FRESH);
    return () => clearInterval(again);
  }, [prepare, ready]);

  const check = (form: FormData) => run(async () => { say({ text: "" }); const error = await prepare(form.get("password")); if (error) say({ text: error, bad: true }); });
  const add = () => options && run(async () => {
    say({ text: "" });
    try {
      const { error } = await finishFace(await startRegistration({ optionsJSON: options }));
      setStep(error ? "password" : "done");
      say(error ? { text: error, bad: true } : { text: name === "Face ID" ? "Face ID is on. You'll use it next time you log in." : "Your passkey is saved. You'll use it next time you log in." });
    } catch (error) {
      const kind = error instanceof Error ? error.name : "";
      if (kind === "InvalidStateError") { setStep("done"); say({ text: "It's already on for this device. Log out and back in with your password once, and it will be offered first." }); }
      else say({ text: kind === "NotAllowedError" ? "That was cancelled or timed out. Tap the button to try again." : "That didn't work. Reload the page and try again.", bad: true });
    }
  });
  const button = <button type="button" disabled={busy || !options} onClick={add} className="button">{busy ? "Waiting" : name === "Face ID" ? "Turn on Face ID" : "Create passkey"}</button>;
  const message = <p role="status" className={`text-sm empty:hidden ${said.bad ? "text-loss" : "text-soft"}`}>{said.text}</p>;
  return { step, busy, check, button, message };
}

function Password({ busy, check }: { busy: boolean; check: (form: FormData) => void }) {
  return (
    <form action={check}>
      <label htmlFor="face-password" className="mb-1 block text-sm text-soft">Enter the site&apos;s password to start</label>
      <div className="flex gap-2"><input id="face-password" name="password" type="password" autoComplete="current-password" required maxLength={200} className="field min-w-0 flex-1" /><button disabled={busy} className="button-quiet">{busy ? "Checking" : "Continue"}</button></div>
    </form>
  );
}

export function FaceSetup({ name, recent }: { name: string; recent: boolean }) {
  const able = useSyncExternalStore(never, browserSupportsWebAuthn, () => true);
  const { step, busy, check, button, message } = useSetup(name, recent);
  if (!able) return <p>This browser can&apos;t do it. Try Safari on your iPhone.</p>;
  return <div className="space-y-2">{step === "password" ? <Password busy={busy} check={check} /> : step === "tap" && button}{message}</div>;
}

/** Shown once you've just logged in with a password. It stays as it was first drawn, so the result can be read after it's turned on. */
export function FaceOffer({ show, name, later }: { show: boolean; name: string; later: string }) {
  const path = usePathname();
  const [first] = useState({ show, path });
  const [hidden, hide] = useState(false);
  const [able, setAble] = useState(false);
  useEffect(() => { if (first.show) void platformAuthenticatorIsAvailable().then(setAble, () => {}); }, [first]);
  if (!first.show || !able || hidden || path === "/settings") return null;
  return <Offer name={name} moved={path !== first.path} close={(remember) => { if (remember) document.cookie = `${later}=1;path=/;max-age=${30 * 86_400};samesite=lax`; hide(true); }} />;
}

function Offer({ name, moved, close }: { name: string; moved: boolean; close: (remember: boolean) => void }) {
  const { step, busy, check, button, message } = useSetup(name, true);
  if (step === "done" && moved) return null;
  return (
    <section aria-label={name === "Face ID" ? "Turn on Face ID" : "Save a passkey"} className="card mb-4 flex flex-col items-start gap-3 p-5">
      {step !== "done" && <p>{name === "Face ID" ? "Use Face ID next time, instead of typing your password?" : "Save a passkey, so you don't have to type your password next time?"}</p>}
      {step === "password" && <Password busy={busy} check={check} />}
      {step !== "done" && <div className="flex flex-wrap gap-2">{step === "tap" && button}<button type="button" onClick={() => close(true)} className="button-quiet">Not now</button></div>}
      {message}
      {step === "done" && <button type="button" onClick={() => close(false)} className="button-quiet">OK</button>}
    </section>
  );
}

export function FaceKeys({ keys }: { keys: { id: string; name: string; about: string }[] }) {
  const [state, remove, busy] = useActionState(removeFace, {});
  return (
    <div>
      <ul className="divide-y divide-line">{keys.map((k) => (
        <li key={k.id} className="flex items-center justify-between gap-4 py-2"><span className="min-w-0">{k.name}<span className="block break-words text-sm text-soft">{k.about}</span></span>
          <form action={remove}><input type="hidden" name="id" value={k.id} /><button disabled={busy} aria-label={`Remove ${k.name}, ${k.about}`} className="min-h-11 text-sm link disabled:opacity-60">Remove</button></form></li>))}</ul>
      <p role="status" className="text-sm text-loss empty:hidden">{state.error}</p>
    </div>
  );
}
