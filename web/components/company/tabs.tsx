"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const TABS = [["", "Overview"], ["/scores", "Scores"], ["/health", "Financial health"], ["/valuation", "Valuation"], ["/forecast", "Forecast"], ["/risks", "Risks"], ["/rivals", "Rivals"], ["/statements", "Statements"], ["/dividends", "Dividends"], ["/news", "Last 30 days"]] as const;

export function CompanyTabs({ ticker, fund }: { ticker: string; fund: boolean }) {
  const path = usePathname();
  const base = `/analyse/${ticker}`;
  const bar = useRef<HTMLElement>(null);
  useEffect(() => { // on a phone the tabs scroll sideways, so keep the current one in view
    const tab = bar.current?.querySelector<HTMLElement>("[aria-current]");
    if (bar.current && tab) bar.current.scrollLeft = tab.offsetLeft - (bar.current.clientWidth - tab.offsetWidth) / 2;
  }, [path]);
  return (
    <nav ref={bar} aria-label="Company" className="relative mb-6 overflow-x-auto border-b border-line">
      <ul className="flex min-w-max">
        {TABS.filter(([end]) => !fund || end === "" || end === "/news").map(([end, name]) => {
          const here = decodeURIComponent(path).toLowerCase() === (base + end).toLowerCase();
          return <li key={name}><Link href={base + end} aria-current={here ? "page" : undefined} className={`flex min-h-11 items-center border-b-2 px-3 text-sm ${here ? "border-brand" : "border-transparent text-soft hover:text-ink"}`}>{name}</Link></li>;
        })}
      </ul>
    </nav>
  );
}
