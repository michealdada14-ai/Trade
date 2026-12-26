import { cookies } from "next/headers";
import { COOKIE, tokenIsValid } from "@/lib/auth/session";
import { makeBackup } from "@/lib/backup";
import { canSave } from "@/lib/store";

export async function GET() {
  if (!tokenIsValid((await cookies()).get(COOKIE)?.value)) return new Response(null, { status: 401 });
  if (!canSave()) return new Response(null, { status: 404 });
  try {
    const name = `white-lotus-backup-${new Date().toISOString().slice(0, 10)}.json`;
    return new Response(JSON.stringify(await makeBackup(), null, 2), { headers: { "content-type": "application/json", "content-disposition": `attachment; filename="${name}"`, "cache-control": "no-store" } });
  } catch (error) {
    console.error("The backup failed:", error instanceof Error ? error.message.slice(0, 200) : "unknown");
    return new Response(null, { status: 503 });
  }
}
