import type { Metadata } from "next";
import { EventList } from "@/components/event-list";
import { NewsList } from "@/components/news-list";
import { NoHoldings } from "@/components/no-holdings";
import { PageHead, Panel } from "@/components/ui";
import { data } from "@/lib/data";
import type { Story } from "@/lib/data/types";
import { loadEvents } from "@/lib/events";
import { loadPortfolio } from "@/lib/holdings";

export const metadata: Metadata = { title: "News" };

const newest = (stories: Story[]) => [...new Map(stories.map((s) => [s.url, s])).values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 25);

export default async function News() {
  const { companies, problem, lost } = await loadPortfolio();
  const [results, found] = await Promise.all([Promise.all(companies.map((c) => data.news(c.ticker, c.name).catch(() => null))), loadEvents(companies)]);
  // At most four a company, so one that's always in the news doesn't push the others out.
  const events = found.flatMap((c) => c.events.filter((e) => e.from === "headline" || e.big).slice(0, 4).map((e) => ({ ...e, company: c }))).sort((a, b) => b.date.localeCompare(a.date));
  const stories = (results.length || lost) && results.every((r) => r === null) ? null : newest(results.flatMap((r) => r ?? []));
  return (
    <>
      <PageHead title="News">Recent headlines about the companies you own.</PageHead>
      {problem ? <NoHoldings problem={problem} /> : <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel title="Politics, people and legal" note="What it means for you"><EventList events={events} empty="Nothing found for your companies." failed={found.some((c) => c.failed > 0)} /></Panel>
        <Panel title="All headlines" note="From Yahoo Finance"><NewsList stories={stories} /></Panel>
      </div>}
    </>
  );
}
