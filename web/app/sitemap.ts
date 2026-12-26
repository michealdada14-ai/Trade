import type { MetadataRoute } from "next";

/** Only the three pages that work without logging in. */
export default function sitemap(): MetadataRoute.Sitemap {
  const site = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const base = site ? `https://${site}` : "http://localhost:3000";
  return ["/login", "/privacy", "/terms"].map((path) => ({ url: base + path }));
}
