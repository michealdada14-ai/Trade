import { handleSchedule } from "@vercel/schedules";
import { searchOn } from "@/lib/search";

export const maxDuration = 300;

/** Run every hour by Vercel's scheduler (see vercel.json). It has no public address and sends no notifications. */
export const POST = handleSchedule(async ({ executionId, scheduledAt }) => {
  if (Date.now() - scheduledAt.getTime() > 3_600_000) return;
  const { checked, failed, finds } = await searchOn(executionId);
  console.log(`Search: ${checked} companies checked, ${failed} didn't load, ${finds} finds`);
});
