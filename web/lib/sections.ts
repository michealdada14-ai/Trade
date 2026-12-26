export type Section = { path: string; name: string; group: string; };

/** One list drives the menu. */
export const SECTIONS: Section[] = [
  { path: "/", name: "Dashboard", group: "Overview" },
  { path: "/checkin", name: "Monthly check-in", group: "Overview" },
  { path: "/finds", name: "Finds", group: "Overview" },
  { path: "/news", name: "News", group: "Overview" },
  { path: "/alerts", name: "Alerts", group: "Overview" },
  { path: "/analyse", name: "Analyse a company", group: "Research" },
  { path: "/health", name: "Financial health", group: "Research" },
  { path: "/valuation", name: "Valuation", group: "Research" },
  { path: "/forecasts", name: "Forecasts", group: "Research" },
  { path: "/risks", name: "Risks", group: "Research" },
  { path: "/compare", name: "Compare", group: "Research" },
  { path: "/analyst", name: "AI analyst", group: "Research" },
  { path: "/screener", name: "Screener", group: "Discover" },
  { path: "/watchlist", name: "Watchlist", group: "Discover" },
  { path: "/portfolio", name: "Portfolio", group: "Your money" },
  { path: "/suggestions", name: "Suggestions", group: "Your money" },
  { path: "/plan", name: "Next investment", group: "Your money" },
  { path: "/reasons", name: "My reasons", group: "Your money" },
  { path: "/record", name: "Track record", group: "Your money" },
  { path: "/activity", name: "Activity", group: "Your money" },
  { path: "/settings", name: "Settings", group: "Your money" },
];

export const GROUPS = [...new Set(SECTIONS.map((s) => s.group))];
