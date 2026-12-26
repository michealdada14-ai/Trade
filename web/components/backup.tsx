"use client";

import { ChevronDown } from "lucide-react";
import { startTransition, useActionState, useState, useTransition } from "react";
import { restore } from "@/lib/backup-actions";

/** Phones get their own save or share sheet. Computers get a normal download. */
async function keepFile(file: File): Promise<void> {
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { return await navigator.share({ files: [file] }); } catch (error) { if (error instanceof Error && error.name === "AbortError") throw error; }
  }
  const url = URL.createObjectURL(file);
  const link = Object.assign(document.createElement("a"), { href: url, download: file.name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function BackupTools() {
  const [said, say] = useState<{ text: string; bad?: boolean }>({ text: "" });
  const [busy, run] = useTransition();
  const [state, send, restoring] = useActionState(restore, {});
  const download = () => run(async () => {
    say({ text: "" });
    try {
      const reply = await fetch("/settings/backup", { cache: "no-store" });
      if (!reply.ok || !reply.headers.get("content-type")?.includes("json")) throw new Error("no backup");
      const name = reply.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] ?? "white-lotus-backup.json";
      await keepFile(new File([await reply.text()], name, { type: "application/json" }));
      say({ text: "Backup ready. Keep it somewhere private, such as iCloud Drive." });
    } catch (error) { say(error instanceof Error && error.name === "AbortError" ? { text: "Cancelled, so nothing was saved." } : { text: "The backup didn't load. Try again in a moment.", bad: true }); }
  });
  return (
    <>
      <div className="space-y-3 p-5">
        <p>Saves your watchlist, holdings, reasons and track record in one file. It never includes your password or any keys, but it does show what you own, so keep it private.</p>
        <button type="button" onClick={download} disabled={busy} className="button">{busy ? "Preparing" : "Download backup"}</button>
        <p role="status" className={`text-sm empty:hidden ${said.bad ? "text-loss" : "text-soft"}`}>{said.text}</p>
      </div>
      <details className="border-t border-line"><summary className="flex min-h-11 cursor-pointer items-center gap-1.5 px-5 text-sm text-soft hover:text-ink">Restore from a backup<ChevronDown aria-hidden="true" size={16} strokeWidth={1.75} className="turn" /></summary>
        <form onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => send(data)); }} className="space-y-4 px-5 pb-5">
          <div><label htmlFor="backup-file" className="mb-1 block text-sm text-soft">Backup file</label><input id="backup-file" name="file" type="file" accept=".json,application/json" required className="block w-full text-sm" /></div>
          <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" name="sure" value="yes" required className="size-5 shrink-0" />Replace my current lists with the ones in this file</label>
          <button disabled={restoring} className="button-quiet">{restoring ? "Restoring" : "Restore"}</button>
          <p role="status" className={`text-sm empty:hidden ${state.error ? "text-loss" : "text-soft"}`}>{state.error ?? state.done}</p>
        </form>
      </details>
    </>
  );
}
