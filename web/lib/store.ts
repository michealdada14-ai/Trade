import "server-only";
import { BlobPreconditionFailedError, get, put } from "@vercel/blob";
import { readFile, writeFile } from "node:fs/promises";
import { cache } from "react";
import { readHoldings } from "./portfolio";
import { NOTHING, Saved } from "./saved";

/** One private file in Vercel's storage. On a computer, LOCAL_STORE can name a file to use instead. */
const FILE = "longview.json";
const local = () => (process.env.VERCEL ? undefined : process.env.LOCAL_STORE);
export const canSave = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID || local());

type Loaded = { state: Saved; etag: string | null; problem: "missing" | "invalid" | null };

async function load(): Promise<{ text: string; etag: string } | null> {
  const path = local();
  if (path) return readFile(path, "utf8").then((text) => ({ text, etag: "local" }), (e: NodeJS.ErrnoException) => { if (e.code === "ENOENT") return null; throw e; });
  if (!canSave()) return null;
  const file = await get(FILE, { access: "private", useCache: false });
  return file?.stream ? { text: await new Response(file.stream).text(), etag: file.blob.etag } : null;
}

/** Until something is saved on the site, holdings come from the PORTFOLIO_JSON setting. A storage failure throws, so it never looks like an empty portfolio. */
async function fresh(): Promise<Loaded> {
  const file = await load();
  if (file) return { state: Saved.parse(JSON.parse(file.text)), etag: file.etag, problem: null };
  const { holdings, problem } = readHoldings(process.env.PORTFOLIO_JSON);
  return { state: { ...NOTHING, holdings }, etag: null, problem };
}
export const readSaved = cache(fresh);

/** Applies a change to the latest copy. If another device saved in between, it reads again and retries. */
export async function save(apply: (state: Saved) => Saved): Promise<void> {
  if (!canSave()) throw new Error("Storage isn't set up");
  for (let attempt = 1; ; attempt++) {
    const { state, etag } = await fresh();
    const text = JSON.stringify(Saved.parse(apply(state)));
    const path = local();
    if (path) return writeFile(path, text);
    try {
      await put(FILE, text, { access: "private", contentType: "application/json", addRandomSuffix: false, ...(etag ? { ifMatch: etag, allowOverwrite: true } : { allowOverwrite: false }) });
      return;
    } catch (error) {
      if (attempt === 3 || !(error instanceof BlobPreconditionFailedError)) throw error;
    }
  }
}
