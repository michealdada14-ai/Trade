import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FINDINGS, IDEAS, SCORE_PARTS } from "@/lib/engine/plain";

const source = (name: string) => readFileSync(`lib/engine/${name}.ts`, "utf8");
const all = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].flatMap((m) => m.slice(1)).filter(Boolean) as string[];

describe("plain explanations", () => {
  it("cover every warning, pass and strength, with none left over", () => {
    const titles = new Set([...all(source("risks"), /\["([A-Z][^"]+)", "([A-Z][^"]+)"\]/g), ...all(source("risks"), /title: "([^"]+)"/g), ...all(source("highlights"), /title: "([^"]+)"/g)]);
    expect(titles.size).toBeGreaterThan(35);
    expect(Object.keys(FINDINGS).sort()).toEqual([...titles].sort());
  });
  it("cover every part of the scores", () => expect(Object.keys(SCORE_PARTS).sort()).toEqual([...new Set(all(source("scores"), /part\("([^"]+)"/g))].sort()));
  it("cover every suggestion", () => {
    const labels = /const ORDER[^=]*= \[([^\]]+)\]/.exec(source("ideas"))?.[1] ?? "";
    expect(Object.keys(IDEAS).sort()).toEqual(all(labels, /"([^"]+)"/g).sort());
  });
});
