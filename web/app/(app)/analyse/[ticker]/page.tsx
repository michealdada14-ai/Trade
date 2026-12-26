import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HistoryChart } from "@/components/history-chart";
import { Change, Origin, PageHead, Panel } from "@/components/ui";
import { data } from "@/lib/data";
import { money } from "@/lib/format";
import { SECTIONS } from "@/lib/sections";

type Props = { params: Promise<{ ticker: string }> };

async function find(params: Props["params"]) {
  const { ticker } = await params;
  return /^[A-Za-z0-9.-]{1,12}$/.test(ticker) ? data.company(ticker) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await find(params))?.name ?? "Not found" };
}

export default async function CompanyPage({ params }: Props) {
  const company = await find(params);
  if (!company) notFound();
  const prices = await data.prices(company.ticker);
  const next = SECTIONS.filter((s) => s.group === "Research" && s.phase);
  const symbol = money(0, company.price.currency, 0).replace("0", "");
  return (
    <>
      <PageHead title={company.name}>{company.summary}</PageHead>
      <div className="mb-6">
        <p className="num text-4xl">{money(company.price.value, company.price.currency)}</p>
        <p className="mb-1"><Change value={company.dayChange.value} digits={2} /> today</p>
        <Origin figure={company.price} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Share price" note={`${company.price.currency} · sample data`} className="lg:col-span-2">
          <HistoryChart rows={prices.map((p) => ({ date: p.date, price: p.value }))} series={[{ key: "price", name: company.name, color: "var(--color-series-1)" }]} label={`${company.name} share price`} prefix={symbol} />
        </Panel>
        <Panel title="Still to be built">
          <ul className="divide-y divide-line">{next.map((s) => <li key={s.path} className="px-4 py-3"><p>{s.name}</p><p className="text-sm text-soft">{s.intro} Phase {s.phase}.</p></li>)}</ul>
        </Panel>
      </div>
    </>
  );
}
