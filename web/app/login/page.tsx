import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/login-form";
import { Logo } from "@/components/logo";
import { MIN_PASSWORD, safePath, setupProblem } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const problem = setupProblem();
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 pb-32 pt-16">
      <div className="mb-10 text-xl"><Logo /></div>
      <h1 className="mb-1">Log in</h1>
      <p className="mb-6 text-soft">This is a private site.</p>
      {!problem ? <LoginForm next={safePath((await searchParams).next)} /> :
        <p role="alert" className="border border-line bg-panel p-4">{problem === "short" ? "The site is locked because its password is too short." : "The site is locked because it has no password yet."} In Vercel, set <code className="num text-sm">APP_PASSWORD</code> to at least {MIN_PASSWORD} characters, then redeploy.</p>}
      <p className="mt-10 flex gap-5 text-sm text-soft"><Link href="/privacy" className="underline underline-offset-4">Privacy</Link><Link href="/terms" className="underline underline-offset-4">Terms</Link></p>
    </main>
  );
}
