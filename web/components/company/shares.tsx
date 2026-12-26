import { share } from "@/lib/format";

/** Parts of a whole, as labelled bars. */
export function Shares({ rows }: { rows: { name: string; share: number }[] }) {
  if (!rows.length) return <p className="p-5 text-soft">Not available.</p>;
  return <ul className="space-y-3 p-5">{rows.map((r) => <li key={r.name}><div className="flex justify-between gap-3 text-sm"><span>{r.name}</span><span className="num">{share(r.share)}</span></div><div aria-hidden="true" className="mt-1 h-2 overflow-clip rounded-full bg-raised"><div className="h-full rounded-full grow bg-series-1" style={{ width: `${Math.min(100, r.share * 100)}%` }} /></div></li>)}</ul>;
}
