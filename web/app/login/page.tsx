import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/login-form";
import { Logo } from "@/components/logo";
import { Lotus } from "@/components/lotus";
import { problemFrom } from "@/lib/auth/problems";
import { MIN_PASSWORD, safePath, setupProblem } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[]; problem?: string | string[] }> }) {
  const problem = setupProblem();
  const query = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 pb-[38dvh] pt-10">
      <Lotus size="min(125vw, 76dvh)" bloom className="rise pointer-events-none fixed left-1/2 top-[66dvh] -z-10 -translate-x-1/2" />
      <div className="mb-10 text-xl"><Logo /></div>
      <h1 className="mb-6 text-4xl">Play the long game</h1>
      {!problem ? <LoginForm next={safePath(query.next)} problem={problemFrom(query.problem)} /> :
        <p role="alert" className="card p-5">{problem === "short" ? "The site is locked because its password is too short." : "The site is locked because it has no password yet."} In Vercel, set <code className="num text-sm">APP_PASSWORD</code> to at least {MIN_PASSWORD} characters, then redeploy.</p>}
      <p className="mt-6 flex gap-5 text-sm text-soft"><Link href="/privacy" className="link">Privacy</Link><Link href="/terms" className="link">Terms</Link></p>
    </main>
  );
}
