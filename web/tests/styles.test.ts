import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("never gives two animations the same name, because the second would silently replace the first everywhere", () => {
  const names = [...readFileSync("app/globals.css", "utf8").matchAll(/@keyframes ([\w-]+)/g)].map((m) => m[1]);
  expect(names.length).toBeGreaterThan(0);
  expect(names).toEqual([...new Set(names)]);
});
