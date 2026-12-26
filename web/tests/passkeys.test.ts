import { createHash, createSign, generateKeyPairSync } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { finishLogin, type Key, makeTicket, noteUse, readKeys, readTicket, removeKey, type Site, siteFrom } from "@/lib/auth/passkeys";
import { seal, tokenIsValid } from "@/lib/auth/session";

const site: Site = { host: "lotus.test", origin: "https://lotus.test" };
const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");
const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const jwk = publicKey.export({ format: "jwk" });
const cose = b64(Buffer.concat([Buffer.from("a50102032620012158", "hex"), Buffer.from([32]), Buffer.from(jwk.x ?? "", "base64url"), Buffer.from("225820", "hex"), Buffer.from(jwk.y ?? "", "base64url")]));
const id = b64("a-phone");
let folder = "";

const stored = () => join(folder, "saved.json.passkeys.json");
function keep(change: Partial<Key> = {}) {
  const made = { id, key: cose, host: site.host, ...change };
  const key = { ...made, name: "iPhone", added: "2026-12-26", count: 0, seal: change.seal ?? seal("passkey", `${made.id} ${made.key} ${made.host}`) };
  writeFileSync(stored(), JSON.stringify({ version: 1, keys: [key] }));
}
/** Does what a phone does: signs the question together with the address it's really on. */
function phone(challenge: string, { origin = site.origin, host = site.host, flags = 0x05, count = 0, handle = seal("owner", site.host) ?? "" } = {}) {
  const client = Buffer.from(JSON.stringify({ type: "webauthn.get", challenge, origin, crossOrigin: false }));
  const counter = Buffer.alloc(4);
  counter.writeUInt32BE(count);
  const auth = Buffer.concat([createHash("sha256").update(host).digest(), Buffer.from([flags]), counter]);
  const signature = createSign("sha256").update(Buffer.concat([auth, createHash("sha256").update(client).digest()])).sign(privateKey);
  return { id, rawId: id, type: "public-key", clientExtensionResults: {}, response: { clientDataJSON: b64(client), authenticatorData: b64(auth), signature: b64(signature), userHandle: handle } };
}

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "passkeys-"));
  process.env.LOCAL_STORE = join(folder, "saved.json");
  process.env.APP_PASSWORD = "a long test password";
  keep();
});

describe("logging in with a passkey", () => {
  it("accepts the phone that was added, and notes the date", async () => {
    const { challenge, ticket } = makeTicket("login", site);
    const result = await finishLogin(site, ticket, phone(challenge, { count: 3 }));
    expect(result).toMatchObject({ key: { id }, count: 3 });
    if (typeof result !== "string") await noteUse(result);
    expect((await readKeys())[0]).toMatchObject({ count: 3, used: new Date().toISOString().slice(0, 10) });
  });
  it("refuses a reply signed on a copycat site", async () => {
    const { challenge, ticket } = makeTicket("login", site);
    expect(await finishLogin(site, ticket, phone(challenge, { origin: "https://lotus-login.test" }))).toBe("failed");
    expect(await finishLogin(site, ticket, phone(challenge, { host: "lotus-login.test" }))).toBe("failed");
  });
  it("refuses a reply when the phone didn't check a face or passcode", async () => {
    const { challenge, ticket } = makeTicket("login", site);
    expect(await finishLogin(site, ticket, phone(challenge, { flags: 0x01 }))).toBe("failed");
  });
  it("refuses a changed signature, a different question and a counter that went backwards", async () => {
    const { challenge, ticket } = makeTicket("login", site);
    const good = phone(challenge);
    expect(await finishLogin(site, ticket, { ...good, response: { ...good.response, signature: phone("other").response.signature } })).toBe("failed");
    expect(await finishLogin(site, ticket, phone(makeTicket("login", site).challenge))).toBe("failed");
    const used = await finishLogin(site, ticket, phone(challenge, { count: 9 }));
    if (typeof used !== "string") await noteUse(used);
    expect(await finishLogin(site, ticket, phone(challenge, { count: 4 }))).toBe("failed");
  });
  it("refuses rubbish without failing", async () => {
    for (const reply of [null, {}, "x", { ...phone("x"), id: "../" }]) expect(await finishLogin(site, makeTicket("login", site).ticket, reply)).toBe("failed");
  });
  it("stops working once it's removed, or the site's password changes", async () => {
    const { challenge, ticket } = makeTicket("login", site);
    const before = phone(challenge);
    process.env.APP_PASSWORD = "a different long password";
    expect(await readKeys()).toEqual([]);
    const fresh = makeTicket("login", site);
    expect(await finishLogin(site, fresh.ticket, { ...phone(fresh.challenge), response: { ...phone(fresh.challenge).response, userHandle: before.response.userHandle } })).toBe("old");
    process.env.APP_PASSWORD = "a long test password";
    await removeKey(id);
    expect(await finishLogin(site, ticket, before)).toBe("old");
  });
  it("ignores a key put straight into storage, or made for another address", async () => {
    for (const change of [{ seal: "made-up" }, { host: "other.test" }]) {
      keep(change);
      const { challenge, ticket } = makeTicket("login", site);
      expect(await finishLogin(site, ticket, phone(challenge))).toBe("old");
    }
  });
  it("doesn't open storage for strangers", async () => {
    writeFileSync(stored(), "not json, so opening it would throw");
    const { challenge, ticket } = makeTicket("login", site);
    expect(await finishLogin(site, ticket, phone(challenge, { handle: b64("stranger") }))).toBe("old");
    await expect(finishLogin(site, ticket, phone(challenge))).rejects.toThrow();
  });
});

describe("one-time questions", () => {
  it("only work for their own purpose, address and five minutes", () => {
    const { challenge, ticket } = makeTicket("add", site, 1_000);
    expect(readTicket(ticket, "add", site, 2_000)).toBe(challenge);
    expect(readTicket(ticket, "login", site, 2_000)).toBeNull();
    expect(readTicket(ticket, "add", { ...site, host: "other.test" }, 2_000)).toBeNull();
    expect(readTicket(ticket, "add", site, 1_000 + 5 * 60_000)).toBeNull();
    expect(readTicket(`9${ticket}`, "add", site, 2_000)).toBeNull();
    expect(readTicket(undefined, "add", site)).toBeNull();
  });
  it("can't be used as a login", () => expect(tokenIsValid(makeTicket("login", site).ticket)).toBe(false));
});

it("reads the address it's on, and refuses odd ones", () => {
  expect(siteFrom(new Headers({ host: "lotus.test" }))).toEqual(site);
  expect(siteFrom(new Headers({ host: "localhost:3111" }))).toEqual({ host: "localhost", origin: "http://localhost:3111" });
  expect(siteFrom(new Headers({ host: "evil/@x" }))).toBeNull();
  expect(siteFrom(new Headers())).toBeNull();
});

it("saves nothing that could log anyone in by itself", () => {
  expect(existsSync(stored())).toBe(true);
  expect(readFileSync(stored(), "utf8")).not.toMatch(/PRIVATE|a long test password/);
});
