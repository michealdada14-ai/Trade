import type { Metadata } from "next";
import Link from "next/link";
import { cookies, headers } from "next/headers";
import { FaceLogin } from "@/components/face-login";
import { LoginForm } from "@/components/login-form";
import { Logo } from "@/components/logo";
import { Lotus } from "@/components/lotus";
import { unlockName } from "@/lib/auth/device";
import { KNOWN_COOKIE } from "@/lib/auth/passkeys";
import { problemFrom } from "@/lib/auth/problems";
import { MIN_PASSWORD, safePath, setupProblem } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[]; problem?: string | string[]; out?: string }> }) {
  const problem = setupProblem();
  const query = await searchParams;
  const next = safePath(query.next);
  const name = unlockName((await headers()).get("user-agent"));
  const known = (await cookies()).has(KNOWN_COOKIE); // only where it's been turned on, or the phone would show an empty list
  const typed = <LoginForm next={next} problem={problemFrom(query.problem)} second={known} />;
  return (
    <main className="flex min-h-dvh flex-col overflow-hidden">
      <div className="mx-auto w-full max-w-sm px-5 pt-[9dvh]">
        <div className="mb-10 text-xl"><Logo /></div>
        <h1 className="mb-6 text-4xl">Play the long game</h1>
        {!problem ? <div className="space-y-6">{known && <FaceLogin next={next} name={name} auto={!query.problem && !query.out} />}{typed}{!known && name === "Face ID" && <p className="text-sm text-soft">You can turn on Face ID once you&apos;re in.</p>}</div> :
          <p role="alert" className="card p-5">{problem === "short" ? "The site is locked because its password is too short." : "The site is locked because it has no password yet."} In Vercel, set <code className="num text-sm">APP_PASSWORD</code> to at least {MIN_PASSWORD} characters, then redeploy.</p>}
        <p className="mt-6 flex gap-5 text-sm text-soft"><Link href="/privacy" className="link">Privacy</Link><Link href="/terms" className="link">Terms</Link></p>
      </div>
      <div className="lotus-in pointer-events-none relative mt-10 min-h-28 flex-1"><Lotus size="min(125vw, 76dvh)" className="absolute left-1/2 top-0 -translate-x-1/2" /></div>
    </main>
  );
}
