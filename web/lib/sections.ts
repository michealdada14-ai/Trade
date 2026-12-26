export type Section = { path: string; name: string; group: string; phase?: number; intro?: string; planned?: string[] };

/** One list drives the menu, the page titles and the "coming next" pages. */
export const SECTIONS: Section[] = [
  { path: "/", name: "Dashboard", group: "Overview" },
  { path: "/news", name: "News", group: "Overview" },
  { path: "/analyse", name: "Analyse a company", group: "Research" },
  { path: "/health", name: "Financial health", group: "Research" },
  { path: "/valuation", name: "Valuation", group: "Research" },
  { path: "/forecasts", name: "Forecasts", group: "Research" },
  { path: "/risks", name: "Risks", group: "Research" },
  { path: "/compare", name: "Compare", group: "Research" },
  { path: "/analyst", name: "AI analyst", group: "Research", phase: 8, intro: "Ask questions about a company. It only runs when you press Ask.", planned: ["Answers based on the figures in this site", "Saved reports, so you never pay for the same one twice", "A daily spending limit"] },
  { path: "/screener", name: "Screener", group: "Discover" },
  { path: "/watchlist", name: "Watchlist", group: "Discover" },
  { path: "/portfolio", name: "Portfolio", group: "Your money" },
  { path: "/suggestions", name: "Suggestions", group: "Your money" },
  { path: "/activity", name: "Activity", group: "Your money" },
  { path: "/settings", name: "Settings", group: "Your money" },
];

export const GROUPS = [...new Set(SECTIONS.map((s) => s.group))];
