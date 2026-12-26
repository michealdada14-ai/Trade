import { ArrowUpRight } from "lucide-react";
import { brokerPage } from "@/lib/broker-page";

/** A ticker that opens the share in Trading 212. It has to be a plain link, because phones only open the app from one. */
export function BrokerLink({ ticker, className = "" }: { ticker: string; className?: string }) {
  const page = brokerPage(ticker);
  if (!page) return <span className={className}>{ticker}</span>;
  return <a href={page} target="_blank" rel="noreferrer" className={`link inline-flex min-h-8 items-center gap-0.5 hover:text-ink ${className}`}>{ticker}<ArrowUpRight size={14} strokeWidth={1.75} aria-hidden="true" /><span className="sr-only"> in Trading 212 (opens the app or a new tab)</span></a>;
}

export function BrokerButton({ ticker }: { ticker: string }) {
  const page = brokerPage(ticker);
  return page && <a href={page} target="_blank" rel="noreferrer" className="button-quiet">Open in Trading 212<ArrowUpRight size={18} aria-hidden="true" /><span className="sr-only"> (opens the app or a new tab)</span></a>;
}
