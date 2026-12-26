import "server-only";
import { z } from "zod";
import { readAlerts } from "./alerts";
import { readBook } from "./analyst";
import { Ledger } from "./engine/record";
import { Reasons } from "./engine/reasons";
import { changeLedger, readLedger } from "./my-ideas";
import { changeReasons, readReasons } from "./reasons";
import { Saved } from "./saved";
import { readSaved, save } from "./store";

/** Everything you couldn't get back if storage was lost. Logins, notification addresses and keys are never included. */
export const Backup = z.object({ app: z.literal("White Lotus"), version: z.literal(1), made: z.string(), saved: Saved, reasons: Reasons, record: Ledger });
type Backup = z.infer<typeof Backup>;

/** Any part that fails to load stops the backup, so you never keep half of one without knowing. */
export async function makeBackup() {
  const [{ state }, reasons, record, { log, results }, answers] = await Promise.all([readSaved(), readReasons(), readLedger(), readAlerts(), readBook()]);
  const backup: Backup = { app: "White Lotus", version: 1, made: new Date().toISOString(), saved: state, reasons, record };
  return { ...backup, alsoKept: { alerts: log, results: results ?? [], analystAnswers: answers } };
}

export async function restoreBackup({ saved, reasons, record }: Backup): Promise<void> {
  await save(() => saved);
  await changeReasons(() => reasons);
  await changeLedger(() => record);
}
