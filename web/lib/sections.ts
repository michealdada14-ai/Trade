export type Section = { path: string; name: string; group: string; phase?: number; intro?: string; planned?: string[] };

/** One list drives the menu, the page titles and the "coming next" pages. */
export const SECTIONS: Section[] = [
  { path: "/", name: "Dashboard", group: "Overview" },
  { path: "/news", name: "Market news", group: "Overview", phase: 7, intro: "Headlines about the companies you own or watch.", planned: ["What happened, and why it matters", "Whether it changes the reasons to own the company", "The source and date of every story"] },
  { path: "/analyse", name: "Analyse a company", group: "Research" },
  { path: "/health", name: "Financial health", group: "Research", phase: 2, intro: "How strong the business is, over 1, 3, 5 and 10 years.", planned: ["Growth in sales, profit and earnings per share", "Margins, returns on capital, debt and cash", "Whether each measure is getting better or worse"] },
  { path: "/valuation", name: "Valuation", group: "Research", phase: 3, intro: "What the company might be worth, against its price today.", planned: ["Discounted cash flow and price ratios", "Your own growth, discount rate and forecast length", "Margin of safety, recalculated as you type"] },
  { path: "/forecasts", name: "Forecasts", group: "Research", phase: 4, intro: "Where sales, profit and cash could be in 5 and 10 years.", planned: ["Bull, base and bear cases", "Assumptions you can change", "Estimates always marked apart from reported results"] },
  { path: "/risks", name: "Risks", group: "Research", phase: 5, intro: "Reasons an investment could fail.", planned: ["Debt, falling sales, shrinking margins and weak cash flow", "Share-based pay and dilution", "The figures behind every warning"] },
  { path: "/compare", name: "Compare", group: "Research", phase: 5, intro: "Companies side by side.", planned: ["Growth, profitability, debt, cash flow and valuation", "Which is strongest and which is cheapest"] },
  { path: "/analyst", name: "AI analyst", group: "Research", phase: 8, intro: "Ask questions about a company. It only runs when you press Ask.", planned: ["Answers based on the figures in this site", "Saved reports, so you never pay for the same one twice", "A daily spending limit"] },
  { path: "/screener", name: "Screener", group: "Discover", phase: 5, intro: "Find companies that meet your rules.", planned: ["Filters for size, growth, debt, dividends and scores", "Searches written in plain English"] },
  { path: "/watchlist", name: "Watchlist", group: "Discover", phase: 6, intro: "Companies you're interested in but don't own.", planned: ["Add and remove companies", "The price you'd like to pay"] },
  { path: "/portfolio", name: "Portfolio", group: "Your money", phase: 6, intro: "What you own and how it's doing.", planned: ["Purchase prices, quantities and dividends", "Spread by sector, including inside funds", "Your return against the S&P 500"] },
  { path: "/settings", name: "Settings", group: "Your money" },
];

export const GROUPS = [...new Set(SECTIONS.map((s) => s.group))];
