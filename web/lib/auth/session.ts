import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export const COOKIE = "longview_session";
export const SESSION_DAYS = 30;
export const MIN_PASSWORD = 12;

let cached: { password: string; key: Buffer } | undefined;

/** The signing key comes from the password, so changing the password signs every device out. */
function signingKey(): Buffer | null {
  const password = process.env.APP_PASSWORD ?? "";
  if (password.length < MIN_PASSWORD) return null; // locked until a proper password is set
  if (cached?.password !== password) cached = { password, key: scryptSync(password, "longview-session-v1", 32) };
  return cached.key;
}

export const isConfigured = () => signingKey() !== null;

/** Why the site is locked for everyone. Never says anything about a password that works. */
export function setupProblem(): "missing" | "short" | null {
  if (isConfigured()) return null;
  return process.env.APP_PASSWORD ? "short" : "missing";
}

const sign = (payload: string, key: Buffer) => createHmac("sha256", key).update(payload).digest();

export function passwordMatches(given: string): boolean {
  const key = signingKey();
  if (!key) return false;
  return timingSafeEqual(sign(given, key), sign(process.env.APP_PASSWORD ?? "", key));
}

export function createToken(now = Date.now()): string {
  const key = signingKey();
  if (!key) throw new Error("APP_PASSWORD is not set");
  const payload = `${now + SESSION_DAYS * 86_400_000}.${randomBytes(12).toString("base64url")}`;
  return `${payload}.${sign(payload, key).toString("base64url")}`;
}

export function tokenIsValid(token: string | undefined, now = Date.now()): boolean {
  const key = signingKey();
  const [expires, nonce, signature, extra] = (token ?? "").split(".");
  if (!key || !expires || !nonce || !signature || extra !== undefined) return false;
  const given = Buffer.from(signature, "base64url");
  const expected = sign(`${expires}.${nonce}`, key);
  return given.length === expected.length && timingSafeEqual(given, expected) && Number(expires) > now;
}

/** Only allow redirects to pages inside this site. */
export function safePath(path: unknown): string {
  return typeof path === "string" && /^\/(?![/\\])[\w\-./?=&%]*$/.test(path) ? path : "/";
}
