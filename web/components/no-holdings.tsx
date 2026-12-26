export function NoHoldings({ problem }: { problem: "missing" | "invalid" }) {
  return (
    <div className="max-w-2xl border border-line bg-panel p-4">
      <h2>{problem === "missing" ? "Your holdings aren't set up yet" : "Your holdings couldn't be read"}</h2>
      <p className="mt-1 text-soft">{problem === "missing" ? "Add a private setting called" : "Check for a missing quote mark or comma in"} <code className="num text-sm">PORTFOLIO_JSON</code> in Vercel, then redeploy. It should look like this, where cost is the total you paid in pounds:</p>
      <pre className="num mt-3 overflow-x-auto bg-ground p-3 text-sm" tabIndex={0}>{'[{"ticker":"TSCO.L","quantity":10,"cost":40}]'}</pre>
    </div>
  );
}
