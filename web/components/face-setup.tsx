"use client";

import { browserSupportsWebAuthn, type PublicKeyCredentialCreationOptionsJSON, startRegistration } from "@simplewebauthn/browser";
import { useActionState, useState, useSyncExternalStore, useTransition } from "react";
import { finishFace, removeFace, startFace } from "@/lib/auth/face-actions";

const never = () => () => {};

/** Two steps, because phones only open Face ID straight after a tap, and checking the password takes a moment. */
export function FaceSetup({ name, more }: { name: string; more: boolean }) {
  const able = useSyncExternalStore(never, browserSupportsWebAuthn, () => true);
  const [options, setOptions] = useState<PublicKeyCredentialCreationOptionsJSON | null>(null);
  const [said, say] = useState<{ text: string; bad?: boolean }>({ text: "" });
  const [busy, run] = useTransition();
  if (!able) return <p>This browser can&apos;t do it. Try Safari on your iPhone.</p>;

  const check = (form: FormData) => run(async () => {
    say({ text: "" });
    const answer = await startFace(form.get("password")).catch(() => ({ error: "That didn't work. Reload the page and try again." }));
    if ("error" in answer) say({ text: answer.error, bad: true }); else setOptions(answer.options);
  });
  const add = (optionsJSON: PublicKeyCredentialCreationOptionsJSON) => run(async () => {
    say({ text: "" });
    try {
      const { error } = await finishFace(await startRegistration({ optionsJSON }));
      setOptions(null);
      say(error ? { text: error, bad: true } : { text: `It's on. Next time you log in, use the "Log in with ${name}" button.` });
    } catch (error) {
      const kind = error instanceof Error ? error.name : "";
      if (kind === "InvalidStateError") { setOptions(null); say({ text: "It's already on for this device." }); }
      else say({ text: kind === "NotAllowedError" ? "That was cancelled or timed out. Tap the button to try again." : "That didn't work. Reload the page and try again.", bad: true });
    }
  });

  return (
    <div>
      {options
        ? <button type="button" autoFocus disabled={busy} onClick={() => add(options)} className="button w-full">{busy ? "Waiting" : name === "Face ID" ? "Turn on Face ID" : "Create passkey"}</button>
        : <form action={check}>
            <label htmlFor="face-password" className="mb-1 block text-sm text-soft">{more ? "On another device? Enter the site's password to add it" : "Enter the site's password to start"}</label>
            <div className="flex gap-2"><input id="face-password" name="password" type="password" autoComplete="current-password" required maxLength={200} className="field min-w-0 flex-1" /><button disabled={busy} className="button-quiet">{busy ? "Checking" : "Continue"}</button></div>
          </form>}
      <p role="status" className={`mt-2 text-sm empty:hidden ${said.bad ? "text-loss" : "text-soft"}`}>{said.text}</p>
    </div>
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
