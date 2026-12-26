"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { turnOffAlerts, turnOnAlerts } from "@/lib/alert-actions";

type State = "loading" | "unable" | "blocked" | "off" | "on";
const bytes = (key: string) => Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

export function AlertSwitch({ publicKey, devices, phone }: { publicKey: string; devices: { endpoint: string; name: string; added: string }[]; phone: boolean }) {
  const [state, setState] = useState<State>("loading");
  const [mine, setMine] = useState<string | null>(null);
  const [said, say] = useState<{ text: string; bad?: boolean }>({ text: "" });
  const [busy, run] = useTransition();

  const look = useCallback(async () => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setState("unable");
    if (Notification.permission === "denied") return setState("blocked");
    const current = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
    setMine(current?.endpoint ?? null);
    setState(current && devices.some((d) => d.endpoint === current.endpoint) ? "on" : "off");
  }, [devices]);
  useEffect(() => { void look().catch(() => setState("off")); }, [look]);

  const on = () => run(async () => {
    say({ text: "" });
    try {
      if ((await Notification.requestPermission()) !== "granted") { say({ text: "Notifications weren't allowed, so alerts are still off.", bad: true }); return void look(); }
      await navigator.serviceWorker.register("/sw.js");
      const { pushManager } = await navigator.serviceWorker.ready;
      await (await pushManager.getSubscription())?.unsubscribe(); // an old one may belong to a key that's gone
      const answer = await turnOnAlerts((await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(publicKey) })).toJSON());
      say({ text: answer.error ?? answer.done ?? "", bad: Boolean(answer.error) });
    } catch { say({ text: "That didn't work. Close the app, open it again and retry.", bad: true }); }
  });
  const off = (endpoint: string) => run(async () => {
    const answer = await turnOffAlerts(endpoint).catch(() => ({ error: "That didn't work. Try again in a moment.", done: undefined }));
    if (!answer.error && endpoint === mine) await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription().then((s) => s?.unsubscribe());
    say({ text: answer.error ?? answer.done ?? "", bad: Boolean(answer.error) });
  });

  return (
    <div className="space-y-4 p-5">
      {state === "unable" && (phone
        ? <div className="space-y-2"><p>iPhones only allow alerts from the Home Screen app.</p><ol className="list-decimal space-y-1 pl-5 text-sm text-soft"><li>In Safari, tap Share, then Add to Home Screen.</li><li>Open White Lotus from its new icon and log in.</li><li>Come back to this page and turn on alerts.</li></ol></div>
        : <p>This browser can&apos;t show alerts. Try the Home Screen app on your iPhone, or Chrome on a computer.</p>)}
      {state === "blocked" && <p>Notifications are blocked. {phone ? "Open your iPhone's Settings, then Notifications, then White Lotus, and allow them." : "Allow them for this site in your browser's settings."} Then reload this page.</p>}
      {state === "off" && <><p>Get a notification on this device, even when the site is closed.</p><button type="button" onClick={on} disabled={busy} className="button">{busy ? "Turning on" : "Turn on alerts"}</button></>}
      {state === "on" && <p>Alerts are on for this device.</p>}
      <p role="status" className={`text-sm empty:hidden ${said.bad ? "text-loss" : "text-gain"}`}>{said.text}</p>
      {devices.length > 0 && <ul className="divide-y divide-line border-t border-line">{devices.map((d) => <li key={d.endpoint} className="flex items-center justify-between gap-4 pt-2"><span>{d.name}{d.endpoint === mine && " (this device)"}<span className="block text-sm text-soft">Added {d.added}</span></span><button type="button" disabled={busy} onClick={() => off(d.endpoint)} aria-label={`Turn off alerts for ${d.name}, added ${d.added}`} className="link min-h-11 text-sm disabled:opacity-60">Turn off</button></li>)}</ul>}
    </div>
  );
}
