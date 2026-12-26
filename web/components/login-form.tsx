"use client";

import { useEffect, useState } from "react";
import { type Problem, PROBLEMS } from "@/lib/auth/problems";

/** Works as a plain form too, so it doesn't depend on this page's code being up to date. */
export function LoginForm({ next, problem, second = false }: { next: string; problem: Problem | null; second?: boolean }) {
  const [waiting, wait] = useState(false);
  useEffect(() => {
    const shown = () => wait(false); // coming back to a page the phone kept in memory
    addEventListener("pageshow", shown);
    return () => removeEventListener("pageshow", shown);
  }, []);
  return (
    <form action="/login/check" method="post" onSubmit={() => wait(true)}>
      <input type="hidden" name="next" value={next} />
      <div aria-hidden="true" className="absolute -left-[9999px]"><label>Leave this empty<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <label htmlFor="password" className="mb-1 block text-sm text-soft">Password</label>
      <input id="password" name="password" type="password" autoComplete="current-password" required maxLength={200} aria-invalid={problem ? true : undefined} aria-describedby={problem ? "login-error" : undefined} className="field" />
      {problem && <p id="login-error" role="alert" className="mt-2 text-sm text-loss">{PROBLEMS[problem]}</p>}
      <button className={`${second ? "button-quiet" : "button"} mt-4 w-full`}>{waiting ? "Checking" : "Log in"}</button>
    </form>
  );
}
