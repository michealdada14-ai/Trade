import { ArrowUpRight } from "lucide-react";

/** Claude doesn't tell the site how much credit is left, so this only says where to look. */
export function TopUp({ className = "" }: { className?: string }) {
  return (
    <div className={`flex flex-wrap items-center justify-between gap-x-6 gap-y-3 ${className}`}>
      <p className="min-w-0 flex-1 basis-60 text-sm text-soft">Answers written on this site use your Claude API credit, which is separate from a Claude Pro plan. Check what&apos;s left or add more there, and keep auto-reload off.</p>
      <a href="https://platform.claude.com/spending/billing" target="_blank" rel="noopener noreferrer" className="button-quiet">Top up Claude credit<ArrowUpRight size={18} aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span></a>
    </div>
  );
}
