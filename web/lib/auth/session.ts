import "server-only";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { cookies } from "next/headers";
import { AWAY, OPENED } from "./lock";

export const COOKIE = "longview_session";
/** A login lasts this long by itself. The open page keeps renewing it, up to the longest time allowed. */
export const SESSION_MINUTES = 2;
export const LONGEST_HOURS = 12;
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

/** No lifetime, so phones and browsers can also drop it when they close. */
export const sessionCookie = () => ({ httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" }) as const;

const sign = (payload: string, key: Buffer) => createHmac("sha256", key).update(payload).digest();

export function passwordMatches(given: string): boolean {
  const key = signingKey();
  if (!key) return false;
  return timingSafeEqual(sign(given, key), sign(process.env.APP_PASSWORD ?? "", key));
}

export function createToken(now = Date.now(), started = now): string {
  const payload = `${now + SESSION_MINUTES * 60_000}.${started}.${randomBytes(12).toString("base64url")}`;
  const signature = seal("session", payload);
  if (!signature) throw new Error("APP_PASSWORD is not set");
  return `${payload}.${signature}`;
}

/** When the login began, or null if it isn't valid. */
function startOf(token: string | undefined, now: number): number | null {
  const [expires = "", started = "", nonce = "", signature = "", extra] = (token ?? "").split(".");
  if (extra !== undefined || !nonce || !sealMatches("session", `${expires}.${started}.${nonce}`, signature)) return null;
  return Number(expires) > now && now - Number(started) < LONGEST_HOURS * 3_600_000 ? Number(started) : null;
}
/** Logged in within the last five minutes, so there's no need to ask for the password again. */
export function isRecent(token: string | undefined, now = Date.now()): boolean {
  const started = startOf(token, now);
  return started !== null && now - started < 5 * 60_000;
}
export const tokenIsValid = (token: string | undefined, now = Date.now()) => startOf(token, now) !== null;

export function renewToken(token: string | undefined, now = Date.now()): string | null {
  const started = startOf(token, now);
  return started === null ? null : createToken(now, started);
}

/** Shared by every way of logging in. */
export function startSession(jar: Awaited<ReturnType<typeof cookies>>): void {
  jar.set(COOKIE, createToken(), sessionCookie());
  jar.set(OPENED, "1", { ...sessionCookie(), httpOnly: false, maxAge: 60 });
  jar.delete(AWAY);
}

/** A signature only this site can make. The label stops one kind passing as another, and changing the password breaks them all. */
export function seal(kind: "owner" | "passkey" | "challenge" | "session", value: string): string | null {
  const key = signingKey();
  return key && sign(`${kind} ${value}`, key).toString("base64url");
}

export function sealMatches(kind: Parameters<typeof seal>[0], value: string, given: string): boolean {
  const [a, b] = [Buffer.from(seal(kind, value) ?? ""), Buffer.from(given)];
  return a.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}

/** Only allow redirects to pages inside this site. */
export function safePath(path: unknown): string {
  return typeof path === "string" && /^\/(?![/\\])[\w\-./?=&%]*$/.test(path) ? path : "/";
}
