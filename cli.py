"""python cli.py --h1 h1.png --m15 m15.png --m5 m5.png [--context "XAUUSD, risk 1%"] [--json]"""
import argparse
from pathlib import Path

from mtf import analyze, to_markdown

ap = argparse.ArgumentParser()
ap.add_argument("--h1"); ap.add_argument("--m15"); ap.add_argument("--m5")
ap.add_argument("--context", default="")
ap.add_argument("--json", action="store_true")
args = ap.parse_args()

images = {tf: (Path(p).read_bytes(), Path(p).name) if p else None
          for tf, p in (("H1", args.h1), ("M15", args.m15), ("M5", args.m5))}
if not any(images.values()):
    ap.error("give at least one screenshot")
result = analyze(images, args.context)
print(result.model_dump_json(indent=2) if args.json else to_markdown(result))
