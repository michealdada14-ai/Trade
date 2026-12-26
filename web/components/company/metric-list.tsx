import { type Metric, type Reading, SPANS, type Trend } from "@/lib/engine/metrics";
import { percent, show } from "@/lib/format";

/** Always a word as well as a colour and arrow. */
export function TrendLabel({ trend }: { trend: Trend }) {
  const [mark, color] = { "Growing faster": ["▲", "text-gain"], "Growing slower": ["▽", "text-soft"], Improving: ["▲", "text-gain"], Deteriorating: ["▼", "text-loss"], Steady: ["■", "text-soft"], "Not enough data": ["", "text-soft"] }[trend];
  return <span className={`whitespace-nowrap text-sm ${color}`}>{mark && <span aria-hidden="true" className="mr-1.5 text-[0.65rem]">{mark}</span>}{trend}</span>;
}

function Spark({ history }: { history: Metric["history"] }) {
  const known = history.flatMap((h, i) => (h.value === null ? [] : [{ i, value: h.value }]));
  if (known.length < 2) return <span className="hidden w-24 lg:block" />;
  const low = Math.min(...known.map((k) => k.value));
  const range = Math.max(...known.map((k) => k.value)) - low || 1;
  const at = known.map((k) => `${((k.i / (history.length - 1)) * 92 + 2).toFixed(1)},${(26 - ((k.value - low) / range) * 22).toFixed(1)}`);
  return <svg aria-hidden="true" width="96" height="30" viewBox="0 0 96 30" className="hidden lg:block"><polyline points={at.join(" ")} fill="none" stroke="var(--color-series-1)" strokeWidth="2" strokeLinejoin="round" /></svg>;
}

function Value({ reading, metric }: { reading: Reading; metric: Metric }) {
  if (reading.value === null) return <span className="text-soft">{reading.gap === "loss" ? "Loss" : "–"}{reading.gap === "missing" && <span className="sr-only">No data</span>}</span>;
  return <span className="num">{metric.spansAreGrowth ? percent(reading.value) : show(reading.value, metric.unit)}</span>;
}

export function MetricList({ metrics, years }: { metrics: Metric[]; years: number }) {
  const spans = SPANS.filter((s) => s < years);
  return (
    <ul className="divide-y divide-line">
      {metrics.map((m) => (
        <li key={m.key} className="grid items-center gap-x-6 gap-y-3 px-4 py-4 lg:grid-cols-[minmax(0,1fr)_6rem_30rem_8.5rem]">
          <div><h3 className="font-semibold">{m.name}</h3><p className="text-sm text-soft">{m.explain}</p></div>
          <Spark history={m.history} />
          <dl className="grid grid-cols-5 gap-x-2">
            <div><dt className="text-xs text-soft">Latest</dt><dd className="num font-medium max-sm:text-sm">{m.latest === null ? <span className="text-soft">–<span className="sr-only">No data</span></span> : show(m.latest, m.unit)}</dd></div>
            {spans.map((s) => <div key={s}><dt className="text-xs text-soft">{s} yr{s > 1 && "s"}{!m.spansAreGrowth && " ago"}</dt><dd className="max-sm:text-sm"><Value reading={m.spans[s]} metric={m} /></dd></div>)}
          </dl>
          <TrendLabel trend={m.trend} />
        </li>
      ))}
    </ul>
  );
}
