import type { Metadata } from "next";
import { NewsList } from "@/components/news-list";
import { NoHoldings } from "@/components/no-holdings";
import { PageHead, Panel } from "@/components/ui";
import { data } from "@/lib/data";
import type { Story } from "@/lib/data/types";
import { loadPortfolio } from "@/lib/holdings";

export const metadata: Metadata = { title: "News" };

const newest = (stories: Story[]) => [...new Map(stories.map((s) => [s.url, s])).values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 25);

export default async function News() {
  const { companies, problem, lost } = await loadPortfolio();
  const results = await Promise.all(companies.map((c) => data.news(c.ticker, c.name).catch(() => null)));
  const stories = (results.length || lost) && results.every((r) => r === null) ? null : newest(results.flatMap((r) => r ?? []));
  return (
    <>
      <PageHead title="News">Recent headlines about the companies you own.</PageHead>
      {problem ? <NoHoldings problem={problem} /> : <Panel title="Latest" note="Headlines from Yahoo Finance" className="max-w-3xl"><NewsList stories={stories} /></Panel>}
    </>
  );
}
