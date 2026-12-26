import type { Origin as Source } from "@/lib/data/types";
import { day, percent } from "@/lib/format";

export function Panel({ title, note, children, className = "" }: { title: string; note?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 border border-line bg-panel ${className}`}>
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-line px-4 py-3">
        <h2>{title}</h2>{note && <p className="text-xs text-soft">{note}</p>}
      </header>
      {children}
    </section>
  );
}

/** Direction is shown by the sign as well as the colour. */
export function Change({ value, digits }: { value: number; digits?: number }) {
  return <span className={`num ${value > 0 ? "text-gain" : value < 0 ? "text-loss" : "text-soft"}`}>{percent(value, digits)}</span>;
}

export function Origin({ figure }: { figure: Source }) {
  const kind = { reported: "Reported", estimated: "Estimate", market: "Market price" }[figure.kind];
  return <p className="text-xs text-soft">{kind} · {figure.source}{figure.currency && ` · ${figure.currency}`} · {figure.period}{figure.kind === "market" && `, ${day(figure.updated)}`}</p>;
}

export function PageHead({ title, children }: { title: string; children?: React.ReactNode }) {
  return <header className="mb-6"><h1>{title}</h1>{children && <p className="mt-1 max-w-2xl text-soft">{children}</p>}</header>;
}
