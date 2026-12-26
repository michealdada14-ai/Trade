"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE, tokenIsValid } from "./auth/session";
import { Backup, restoreBackup } from "./backup";
import { day } from "./format";
import { canSave } from "./store";

type Result = { error?: string; done?: string };
const LARGEST = 900_000; // characters, under the limit for one request

export async function restore(_: Result, form: FormData): Promise<Result> {
  if (!tokenIsValid((await cookies()).get(COOKIE)?.value)) redirect("/login");
  if (!canSave()) return { error: "Saving isn't set up here." };
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { error: "Choose a backup file first." };
  if (file.size > LARGEST) return { error: "That file is too large to be a White Lotus backup. Nothing was changed." };
  if (form.get("sure") !== "yes") return { error: "Tick the box to confirm. Nothing was changed." };
  let json: unknown;
  try { json = JSON.parse(await file.text()); } catch { return { error: "That isn't a White Lotus backup. Nothing was changed." }; }
  const parsed = Backup.safeParse(json);
  if (!parsed.success) return { error: "That isn't a complete White Lotus backup. Nothing was changed." };
  try { await restoreBackup(parsed.data); } catch (error) {
    console.error("Restoring failed:", error instanceof Error ? error.name : "unknown");
    return { error: "Not everything was restored. Try the same file again in a moment." };
  }
  revalidatePath("/", "layout");
  return { done: `Restored from your backup of ${day(parsed.data.made.slice(0, 10))}.` };
}
