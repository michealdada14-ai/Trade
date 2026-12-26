import type { Screen } from "../data/types";
import type { Facts } from "./ideas";

/** Every search leaves out junk, whatever was asked for. First Yahoo drops the obvious cases, then each match is scored. */
const SMALLEST = 1e8;
export const withoutJunk = (s: Screen): Screen => ({ ...s, minSize: Math.max(s.minSize ?? 0, SMALLEST), minMargin: Math.max(s.minMargin ?? 0, 0) });

const GOOD = 55;
/** Banks, insurers, trusts and property companies keep different accounts, so these rules can't judge them either way. */
export const UNSCORED = "can't be scored";
/** Why a match is left out, or null if it passes. */
export function junk(f: Facts): string | null {
  if (f.quality === null || f.attractiveness === null) return UNSCORED;
  if (f.quality < GOOD) return `business score of ${f.quality}, and it needs ${GOOD}`;
  return f.serious ? `${f.serious} serious ${f.serious === 1 ? "warning" : "warnings"}` : null;
}
