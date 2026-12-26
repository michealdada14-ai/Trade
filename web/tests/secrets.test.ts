import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const git = (...args: string[]) => execFileSync("git", args, { cwd: "..", encoding: "utf8" });
const files = git("ls-files", "--cached", "--others", "--exclude-standard").split("\n").filter((f) => /\.(tsx?|m?js|json|md|css|ya?ml|toml|py|example)$/.test(f) && existsSync(`../${f}`)).map((f) => ({ f, text: readFileSync(`../${f}`, "utf8") }));

describe("keys stay private", () => {
  it("never appear in a file that git would share", () => {
    const key = /sk-ant-[\w-]{20,}|vercel_blob_rw_\w{10,}|gh[pousr]_\w{20,}|AKIA[0-9A-Z]{16}|BEGIN [A-Z ]*PRIVATE KEY/;
    expect(files.length).toBeGreaterThan(100);
    expect(files.filter(({ text }) => key.test(text)).map(({ f }) => f)).toEqual([]);
  });
  it("can't be reached from code sent to visitors", () => {
    const site = files.filter(({ f }) => /^web\/(app|components|lib)\//.test(f));
    expect(site.filter(({ text }) => /^\s*["']use client["']/.test(text) && text.includes("process.env")).map(({ f }) => f)).toEqual([]);
    expect(site.filter(({ text }) => text.includes("NEXT_PUBLIC_")).map(({ f }) => f)).toEqual([]);
    // Next.js refuses to build if one of these files is ever pulled into a visitor's page.
    expect(site.filter(({ text }) => /process\.env\.(ANTHROPIC|T212_API|BLOB|APP_PASSWORD|PORTFOLIO)/.test(text) && !text.includes('import "server-only"')).map(({ f }) => f)).toEqual([]);
  });
  it("are ignored by git in any .env file", () => {
    for (const f of [".env", ".env.local", ".env.production", "web/.env", "web/.env.local", "web/.env.production"]) expect(git("check-ignore", "--no-index", f).trim(), f).toBe(f);
  });
});
