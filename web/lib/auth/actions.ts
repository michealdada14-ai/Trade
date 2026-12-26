"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE } from "./session";

export async function logout(): Promise<void> {
  (await cookies()).delete(COOKIE);
  redirect("/login?out=1"); // so it doesn't ask for Face ID straight away
}
