import "server-only";
import { randomBytes } from "node:crypto";
import { type AuthenticationResponseJSON, generateAuthenticationOptions, generateRegistrationOptions, type RegistrationResponseJSON, verifyAuthenticationResponse, verifyRegistrationResponse } from "@simplewebauthn/server";
import { z } from "zod";
import { storedFile } from "../store";
import { seal, sealMatches, sessionCookie } from "./session";

/** Holds the question a device has to sign, for as long as it's allowed to take. */
export const CHECK_COOKIE = "face_check";
export const CHECK_MINUTES = 5;
/** Holds the id of this device's key, so Face ID is only offered where it's been turned on. It can't log anyone in. */
export const KNOWN_COOKIE = "face_id";
export const knownCookie = () => ({ ...sessionCookie(), maxAge: 400 * 86_400 });
/** Set by "Not now", so the offer isn't made every time. */
export const LATER_COOKIE = "face_later";

const code = z.string().regex(/^[\w-]{1,4000}$/);
const Key = z.object({ id: code, key: code, host: z.string(), name: z.string(), added: z.string(), used: z.string().optional(), count: z.number(), seal: z.string() });
const File = z.object({ version: z.literal(1), keys: z.array(Key) });
export type Key = z.infer<typeof Key>;
const file = storedFile("passkeys.json", (text) => (text === null ? { version: 1 as const, keys: [] } : File.parse(JSON.parse(text))));

/** Keys are sealed, so one written straight into storage, or kept from before a password change, doesn't work. */
const sealed = (k: Pick<Key, "id" | "key" | "host">) => `${k.id} ${k.key} ${k.host}`;
const works = (k: Key) => sealMatches("passkey", sealed(k), k.seal);
export const readKeys = async () => (await file.read()).keys.filter(works);

export type Site = { host: string; origin: string };
/** A passkey belongs to one web address, and the device itself refuses to use it anywhere else. */
export function siteFrom(headers: Headers): Site | null {
  const full = headers.get("host") ?? "";
  const host = full.replace(/:\d+$/, "");
  return /^[a-z0-9.-]+$/.test(host) ? { host, origin: `${host === "localhost" ? "http" : "https"}://${full}` } : null;
}

type Purpose = "login" | "add";
export function makeTicket(purpose: Purpose, site: Site, now = Date.now()): { challenge: string; ticket: string } {
  const body = `${now + CHECK_MINUTES * 60_000}.${randomBytes(32).toString("base64url")}`;
  return { challenge: body.slice(body.indexOf(".") + 1), ticket: `${body}.${seal("challenge", `${purpose} ${site.host} ${body}`)}` };
}

export function readTicket(ticket: string | undefined, purpose: Purpose, site: Site, now = Date.now()): string | null {
  const [expires = "", challenge = "", signature = "", extra] = (ticket ?? "").split(".");
  if (extra !== undefined || !challenge || !sealMatches("challenge", `${purpose} ${site.host} ${expires}.${challenge}`, signature)) return null;
  return Number(expires) > now ? challenge : null;
}

const bytes = (text: string) => new Uint8Array(Buffer.from(text, "base64url"));
const ALGORITHMS = [-7, -257]; // the two every phone and computer supports

export async function startLogin(site: Site) {
  const { challenge, ticket } = makeTicket("login", site);
  return { ticket, options: await generateAuthenticationOptions({ rpID: site.host, challenge: bytes(challenge), userVerification: "required", timeout: 120_000 }) };
}

const LoginReply = z.object({
  id: code, rawId: code, type: z.literal("public-key"), clientExtensionResults: z.looseObject({}).catch({}),
  response: z.object({ clientDataJSON: code, authenticatorData: code, signature: code, userHandle: code }),
});

/** "old" means the device's key isn't one this site accepts any more. "failed" covers everything else that isn't a proper login. */
export async function finishLogin(site: Site, ticket: string | undefined, reply: unknown): Promise<{ key: Key; count: number } | "old" | "failed"> {
  const challenge = readTicket(ticket, "login", site);
  const parsed = LoginReply.safeParse(reply);
  if (!challenge || !parsed.success) return "failed";
  // Checked before storage is opened, so strangers can't use up its free allowance.
  if (!sealMatches("owner", site.host, parsed.data.response.userHandle)) return "old";
  const key = (await readKeys()).find((k) => k.id === parsed.data.id && k.host === site.host);
  if (!key) return "old";
  const result = await verifyAuthenticationResponse({
    response: parsed.data as AuthenticationResponseJSON, expectedChallenge: challenge, expectedOrigin: site.origin, expectedRPID: site.host,
    credential: { id: key.id, publicKey: bytes(key.key), counter: key.count }, requireUserVerification: true,
  }).catch(() => null);
  return result?.verified ? { key, count: result.authenticationInfo.newCounter } : "failed";
}

const today = () => new Date().toISOString().slice(0, 10);
export async function noteUse({ key, count }: { key: Key; count: number }): Promise<void> {
  if (key.used === today() && key.count === count) return;
  await file.change((s) => ({ ...s, keys: s.keys.map((k) => (k.id === key.id ? { ...k, used: today(), count } : k)) }));
}

export async function startAdd(site: Site) {
  const { challenge, ticket } = makeTicket("add", site);
  const mine = (await readKeys()).filter((k) => k.host === site.host);
  const options = await generateRegistrationOptions({
    rpName: "White Lotus", rpID: site.host, userName: "White Lotus", userDisplayName: "White Lotus", userID: bytes(seal("owner", site.host) ?? ""),
    challenge: bytes(challenge), timeout: 120_000, attestationType: "none", supportedAlgorithmIDs: ALGORITHMS, preferredAuthenticatorType: "localDevice",
    excludeCredentials: mine.map((k) => ({ id: k.id })), authenticatorSelection: { residentKey: "required", userVerification: "required", authenticatorAttachment: "platform" },
  });
  return { ticket, options };
}

const AddReply = z.object({
  id: code, rawId: code, type: z.literal("public-key"), clientExtensionResults: z.looseObject({}).catch({}),
  response: z.object({ clientDataJSON: code, attestationObject: z.string().regex(/^[\w-]{1,20000}$/) }),
});
export async function finishAdd(site: Site, ticket: string | undefined, reply: unknown, name: string): Promise<string | null> {
  const challenge = readTicket(ticket, "add", site);
  const parsed = AddReply.safeParse(reply);
  if (!challenge || !parsed.success) return null;
  const result = await verifyRegistrationResponse({
    response: parsed.data as RegistrationResponseJSON, expectedChallenge: challenge, expectedOrigin: site.origin, expectedRPID: site.host, requireUserVerification: true, supportedAlgorithmIDs: ALGORITHMS,
  }).catch(() => null);
  if (!result?.verified) return null;
  const { id, publicKey, counter } = result.registrationInfo.credential;
  const made = { id, key: Buffer.from(publicKey).toString("base64url"), host: site.host };
  const key: Key = { ...made, name, added: today(), count: counter, seal: seal("passkey", sealed(made)) ?? "" };
  await file.change((s) => ({ ...s, keys: [...s.keys.filter((k) => works(k) && k.id !== id), key] }));
  return id;
}

export const removeKey = (id: string) => file.change((s) => ({ ...s, keys: s.keys.filter((k) => k.id !== id) }));
