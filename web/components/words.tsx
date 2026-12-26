import { ChevronDown } from "lucide-react";
import { WORDS, type Word } from "@/lib/engine/plain";

/** Explains the terms used in the table above it. */
export function Words({ list, title = "What do these words mean?" }: { list: readonly Word[]; title?: string }) {
  return (
    <details className="border-t border-line text-sm">
      <summary className="flex min-h-12 cursor-pointer items-center gap-1.5 px-5 text-soft hover:text-ink">{title}<ChevronDown aria-hidden="true" size={16} strokeWidth={1.75} className="turn" /></summary>
      <dl className="grid gap-x-10 gap-y-4 px-5 pb-5 md:grid-cols-2">{list.map((w) => <div key={w}><dt className="font-medium">{WORDS[w][0]}</dt><dd className="text-soft">{WORDS[w][1]}</dd></div>)}</dl>
    </details>
  );
}
