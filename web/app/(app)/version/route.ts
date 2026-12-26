/** Which version of the site is live, so a page left open can tell when it's out of date. */
export const dynamic = "force-dynamic";
export const GET = () => Response.json({ version: process.env.VERCEL_DEPLOYMENT_ID ?? "local" }, { headers: { "Cache-Control": "no-store" } });
