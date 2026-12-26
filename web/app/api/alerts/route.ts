import { handleSchedule } from "@vercel/schedules";
import { checkPrices } from "@/lib/alerts";

export const maxDuration = 300;

/** Run by Vercel's scheduler (see vercel.json). It has no public address. A run delivered more than an hour late is skipped. */
export const POST = handleSchedule(async ({ executionId, scheduledAt }) => {
  if (Date.now() - scheduledAt.getTime() > 3_600_000) return;
  const { checked, alerts, reached } = await checkPrices(executionId);
  console.log(`Price check: ${checked} prices, ${alerts} alerts, ${reached} sent`);
});
