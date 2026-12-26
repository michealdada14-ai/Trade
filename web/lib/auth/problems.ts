/** What the login page can say after a failed try. Only the short code goes in the address. */
export const PROBLEMS = {
  wrong: "Wrong password.",
  wait: "Too many wrong passwords. Wait 15 minutes and try again.",
  empty: "Enter your password.",
  failed: "That didn't work. Try again.",
} as const;
export type Problem = keyof typeof PROBLEMS;
export const problemFrom = (code: unknown): Problem | null => (typeof code === "string" && Object.hasOwn(PROBLEMS, code) ? (code as Problem) : null);
