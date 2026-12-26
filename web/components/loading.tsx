/** Shown while figures are fetched. The ridge keeps drawing itself until they arrive. */
export function Loading({ text = "Loading the latest figures", className = "min-h-[60vh] pt-10" }: { text?: string; className?: string }) {
  return (
    <div role="status" className={`flex flex-col items-start gap-4 text-soft ${className}`}>
      <svg aria-hidden="true" width="120" height="40" viewBox="0 0 120 40"><path d="M2 34C14 32 20 12 32 12s14 18 26 16S76 4 88 6s16 16 30 14" pathLength="100" fill="none" stroke="var(--color-series-1)" strokeWidth="3" strokeLinecap="round" className="trace" /></svg>
      <p>{text}</p>
    </div>
  );
}
