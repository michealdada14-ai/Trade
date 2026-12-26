import Link from "next/link";

export function NoHoldings({ problem }: { problem: "missing" | "invalid" }) {
  return (
    <div className="max-w-2xl border border-line bg-panel p-4">
      <h2>{problem === "missing" ? "No holdings yet" : "Your holdings couldn't be read"}</h2>
      <p className="mt-1 text-soft">{problem === "missing" ? "Add what you own to see its value, risks and scores together." : "The PORTFOLIO_JSON setting in Vercel has a mistake, such as a missing quote mark. Anything you add on the Portfolio page is used instead."}</p>
      <Link href="/portfolio" className="button mt-4">Go to Portfolio</Link>
    </div>
  );
}
