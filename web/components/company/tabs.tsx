"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Glide } from "../glide";

const TABS = [["", "Overview"], ["/results", "Latest results"], ["/scores", "Scores"], ["/health", "Financial health"], ["/valuation", "Valuation"], ["/forecast", "Forecast"], ["/risks", "Risks"], ["/events", "Politics and people"], ["/rivals", "Rivals"], ["/statements", "Statements"], ["/dividends", "Dividends"], ["/news", "Last 30 days"]] as const;

export function CompanyTabs({ ticker, fund }: { ticker: string; fund: boolean }) {
  const path = usePathname();
  const base = `/analyse/${ticker}`;
  const bar = useRef<HTMLElement>(null);
  useEffect(() => { // on a phone the tabs scroll sideways, so keep the current one in view
    const tab = bar.current?.querySelector<HTMLElement>("[aria-current]");
    if (bar.current && tab) bar.current.scrollLeft = tab.offsetLeft - (bar.current.clientWidth - tab.offsetWidth) / 2;
  }, [path]);
  return (
    <nav ref={bar} aria-label="Company" className="relative -mx-4 mb-6 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:px-0">
      <Glide pill="rounded-2xl bg-ink" className="w-max"><ul className="flex">
        {TABS.filter(([end]) => !fund || end === "" || end === "/news").map(([end, name]) => {
          const here = decodeURIComponent(path).toLowerCase() === (base + end).toLowerCase();
          return <li key={name}><Link href={base + end} aria-current={here ? "page" : undefined} className={`press relative flex min-h-11 items-center rounded-2xl px-4 text-sm ${here ? "text-ground" : "text-soft hover:text-ink"}`}>{name}</Link></li>;
        })}
      </ul></Glide>
    </nav>
  );
}
