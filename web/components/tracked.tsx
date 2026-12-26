import Link from "next/link";
import type { Word } from "@/lib/engine/plain";
import type { loadTracked, Report } from "@/lib/report";
import { NoHoldings } from "./no-holdings";
import { PageHead, Panel } from "./ui";
import { Words } from "./words";

type Props = {
  title: string; intro: string; page: string; note: string; heads: string[];
  tracked: Awaited<ReturnType<typeof loadTracked>>; row: (report: Report) => { note: string; cells: string[] }; words?: readonly Word[];
};

/** One line for each company you own or watch. Shared by the valuation, forecasts and risks pages. */
export function Tracked({ title, intro, page, note, heads, tracked: { rows, problem, failed }, row, words }: Props) {
  return (
    <>
      <PageHead title={title}>{intro}</PageHead>
      {problem ? <NoHoldings problem={problem} /> : <Panel title="Companies you own or watch" note={note} className="max-w-4xl">
        {rows.length > 0 && <table className="w-full text-left text-sm">
          <thead className="text-soft"><tr><th scope="col" className="px-5 py-2 font-normal">Company</th>{heads.map((h) => <th key={h} scope="col" className="px-2 py-2 text-right font-normal last:pr-4">{h}</th>)}</tr></thead>
          <tbody>{rows.map((r) => { const { note: about, cells } = row(r); return (
            <tr key={r.company.ticker} className="border-t border-line"><th scope="row" className="px-5 py-3 font-normal"><Link href={`/analyse/${r.company.ticker}/${page}`} className="link">{r.company.name}</Link><span className="block text-xs text-soft">{[r.owned ? "" : "Watching", about].filter(Boolean).join(" · ")}</span></th>{cells.map((c, i) => <td key={heads[i]} className="num px-2 text-right last:pr-4">{c}</td>)}</tr>); })}</tbody>
        </table>}
        {rows.length > 0 && words && <Words list={words} />}
        {!rows.length && !failed && <p className="p-5 text-soft">You don&apos;t own or watch any individual companies yet.</p>}
        {failed > 0 && <p className="border-t border-line p-5 text-sm text-loss">{failed} didn&apos;t load. Try again in a few minutes.</p>}
      </Panel>}
      <Link href="/analyse" className="button mt-6">Analyse another company</Link>
    </>
  );
}
