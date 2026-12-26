import "server-only";
import { BlobPreconditionFailedError, BlobServiceNotAvailable, BlobServiceRateLimited, BlobUnknownError, get, put } from "@vercel/blob";
import { readFile, writeFile } from "node:fs/promises";
import { cache } from "react";
import { readHoldings } from "./portfolio";
import { NOTHING, plainTag, Saved } from "./saved";

/** Private files in Vercel's storage. On a computer, LOCAL_STORE can name a file to use instead. */
const local = (name: string) => { const path = process.env.VERCEL ? undefined : process.env.LOCAL_STORE; return path && (name === "longview.json" ? path : `${path}.${name}`); };
export const canSave = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID || local("longview.json"));

/** Worth another try. The last one also covers two pages creating the same file at once. */
const AGAIN = [BlobPreconditionFailedError, BlobServiceNotAvailable, BlobServiceRateLimited, BlobUnknownError];

/** `parse` gets null when the file doesn't exist yet, and `write` picks what to keep. A storage failure throws, so it never looks like an empty file. */
export function storedFile<T>(name: string, parse: (text: string | null) => T, write: (state: T) => unknown = (state) => state) {
  async function load(): Promise<{ text: string; etag: string } | null> {
    const path = local(name);
    if (path) return readFile(path, "utf8").then((text) => ({ text, etag: "local" }), (e: NodeJS.ErrnoException) => { if (e.code === "ENOENT") return null; throw e; });
    if (!canSave()) return null;
    const file = await get(name, { access: "private", useCache: false, headers: { "accept-encoding": "identity" } });
    return file?.stream ? { text: await new Response(file.stream).text(), etag: plainTag(file.blob.etag) } : null;
  }
  /** Applies a change to the latest copy. If something else saved in between, or storage hiccups, it reads again and retries. */
  async function change(apply: (state: T) => T): Promise<void> {
    if (!canSave()) throw new Error("Storage isn't set up");
    for (let attempt = 1; ; attempt++) {
      const file = await load();
      const text = JSON.stringify(write(apply(parse(file?.text ?? null))));
      const path = local(name);
      if (path) return writeFile(path, text);
      try {
        await put(name, text, { access: "private", contentType: "application/json", addRandomSuffix: false, ...(file ? { ifMatch: file.etag, allowOverwrite: true } : { allowOverwrite: false }) });
        return;
      } catch (error) {
        if (attempt === 4 || !AGAIN.some((kind) => error instanceof kind)) throw error;
        await new Promise((done) => setTimeout(done, attempt * 150 + Math.random() * 150));
      }
    }
  }
  return { read: async () => parse((await load())?.text ?? null), change };
}

type Loaded = { state: Saved; problem: "missing" | "invalid" | null };
/** Until something is saved on the site, holdings come from the PORTFOLIO_JSON setting. */
const file = storedFile("longview.json", (text): Loaded => {
  if (text !== null) return { state: Saved.parse(JSON.parse(text)), problem: null };
  const { holdings, problem } = readHoldings(process.env.PORTFOLIO_JSON);
  return { state: { ...NOTHING, holdings }, problem };
}, (loaded) => Saved.parse(loaded.state));
export const readSaved = cache(file.read);
export const save = (apply: (state: Saved) => Saved) => file.change((loaded) => ({ ...loaded, state: apply(loaded.state) }));
