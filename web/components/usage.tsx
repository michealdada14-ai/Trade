"use client";

import { useSyncExternalStore } from "react";
import { read, subscribe, visits, write } from "@/lib/browser-store";

export function Usage() {
  const raw = useSyncExternalStore(subscribe, () => read("visits"), () => null);
  const rows = Object.entries(visits(raw)).sort((a, b) => b[1] - a[1]);
  const most = rows[0]?.[1] ?? 1;
  if (!rows.length) return <p className="p-4 text-soft">No visits counted yet.</p>;
  return (
    <div className="p-4">
      <ul className="mb-4 space-y-2">{rows.map(([name, count]) => (
        <li key={name} className="grid grid-cols-[9rem_1fr_3rem] items-center gap-3 text-sm"><span>{name}</span><span aria-hidden="true" className="h-2 rounded-r-sm bg-series-1" style={{ width: `${(count / most) * 100}%` }} /><span className="num text-right">{count}</span></li>))}</ul>
      <button type="button" className="min-h-11 text-sm underline underline-offset-4" onClick={() => write("visits", null)}>Clear counts</button>
    </div>
  );
}
