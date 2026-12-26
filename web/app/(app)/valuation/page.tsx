import type { Metadata } from "next";
import Link from "next/link";
import { NoHoldings } from "@/components/no-holdings";
import { PageHead, Panel } from "@/components/ui";
import { rate } from "@/lib/data";
import { fairValue, judge, setUp } from "@/lib/engine/valuation";
import { money } from "@/lib/format";
import { loadOwned } from "@/lib/owned";

export const metadata: Metadata = { title: "Valuation" };

export default async function ValuationIndex() {
  const { rows, problem, failed } = await loadOwned();
  const valued = await Promise.all(rows.map(async ({ company, years }) => {
    const accounts = company.snapshot?.currency ?? "USD";
    try {
      const [toPrice, toDollars] = await Promise.all([rate(accounts, company.price.currency ?? accounts), rate(accounts, "USD")]);
      const result = setUp(company, years, toPrice, toDollars);
      if (result.blocked) return { company, fair: null, view: "Needs a different method" };
      if (!result.setup.profitable) return { company, fair: null, view: "Losing money, so no estimate" };
      const fair = fairValue(result.setup.inputs, result.setup.cases.base);
      const verdict = judge(company.price.value, fair);
      return { company, fair: verdict ? fair : null, view: verdict?.view ?? "No estimate" };
    } catch { return { company, fair: null, view: "Didn't load" }; }
  }));
  return (
    <>
      <PageHead title="Valuation">What the companies you own might be worth, against their price today. Choose one to change the assumptions.</PageHead>
      {problem ? <NoHoldings problem={problem} /> : <Panel title="Companies you own" note="Base case estimates" className="max-w-4xl">
        <table className="w-full text-left text-sm">
          <thead className="text-soft"><tr><th scope="col" className="px-4 py-2 font-normal">Company</th><th scope="col" className="px-2 py-2 text-right font-normal">Price</th><th scope="col" className="px-4 py-2 text-right font-normal">Fair value</th></tr></thead>
          <tbody>{valued.map(({ company, fair, view }) => <tr key={company.ticker} className="border-t border-line"><th scope="row" className="px-4 py-3 font-normal"><Link href={`/analyse/${company.ticker}/valuation`} className="underline decoration-line underline-offset-4 hover:decoration-brand">{company.name}</Link><span className="block text-xs text-soft">{view}</span></th><td className="num px-2 text-right">{money(company.price.value, company.price.currency)}</td><td className="num px-4 text-right">{fair === null ? "–" : money(fair, company.price.currency)}</td></tr>)}</tbody>
        </table>
        {!rows.length && <p className="p-4 text-soft">You don&apos;t own any individual companies, only funds.</p>}
        {failed > 0 && <p className="border-t border-line p-4 text-sm text-loss">{failed} didn&apos;t load. Try again in a few minutes.</p>}
      </Panel>}
      <Link href="/analyse" className="button mt-6">Value another company</Link>
    </>
  );
}
