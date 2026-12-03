"""python cli.py MNQ --h1 h1.png --m15 m15.png --m5 m5.png [--account 50000 --risk 0.5 --context "..." --no-data --json]"""
import argparse
from pathlib import Path

from mtf import SPECS, analyze, evaluate, risk_markdown, snapshot, snapshot_text, to_markdown

ap = argparse.ArgumentParser()
ap.add_argument("symbol", choices=list(SPECS))
ap.add_argument("--h1"); ap.add_argument("--m15"); ap.add_argument("--m5")
ap.add_argument("--account", type=float, default=50000); ap.add_argument("--risk", type=float, default=0.5)
ap.add_argument("--context", default=""); ap.add_argument("--no-data", action="store_true")
ap.add_argument("--json", action="store_true")
args = ap.parse_args()

images = {tf: (Path(p).read_bytes(), Path(p).name) if p else None
          for tf, p in (("H1", args.h1), ("M15", args.m15), ("M5", args.m5))}
if not any(images.values()):
    ap.error("give at least one screenshot")
snap = {} if args.no_data else snapshot(args.symbol)
result = analyze(images, f"Contract: {args.symbol}. Account ${args.account:,.0f}, risk {args.risk}%.\n{args.context}",
                 market_data=snapshot_text(args.symbol, snap))
risk = evaluate(result, args.symbol, args.account, args.risk, snap)
print(result.model_dump_json(indent=2) if args.json else risk_markdown(risk, args.symbol) + "\n" + to_markdown(result))
