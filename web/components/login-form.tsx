"use client";

import { useActionState } from "react";
import { login } from "@/lib/auth/actions";

export function LoginForm({ next }: { next: string }) {
  const [state, action, waiting] = useActionState(login, {});
  return (
    <form action={action}>
      <input type="hidden" name="next" value={next} />
      <div aria-hidden="true" className="absolute -left-[9999px]"><label>Leave this empty<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <label htmlFor="password" className="mb-1 block text-sm text-soft">Password</label>
      <input id="password" name="password" type="password" autoComplete="current-password" required maxLength={200} aria-invalid={state.error ? true : undefined} aria-describedby={state.error ? "login-error" : undefined} className="field" />
      {state.error && <p id="login-error" role="alert" className="mt-2 text-sm text-loss">{state.error}</p>}
      <button className="button mt-4 w-full" disabled={waiting}>{waiting ? "Checking" : "Log in"}</button>
    </form>
  );
}
