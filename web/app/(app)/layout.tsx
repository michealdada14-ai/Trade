import { cookies, headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FaceOffer } from "@/components/face-setup";
import { Nav } from "@/components/nav";
import { Stay } from "@/components/stay";
import { LAUNCH } from "@/lib/auth/lock";
import { unlockName } from "@/lib/auth/device";
import { KNOWN_COOKIE, LATER_COOKIE } from "@/lib/auth/passkeys";
import { COOKIE, isRecent, tokenIsValid } from "@/lib/auth/session";
import { canSave } from "@/lib/store";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // proxy.ts already checks this. Checking twice means one mistake can't expose the site.
  const [jar, sent] = [await cookies(), await headers()];
  const token = jar.get(COOKIE)?.value;
  if (!tokenIsValid(token)) redirect("/login");
  const offer = isRecent(token) && canSave() && !jar.has(KNOWN_COOKIE) && !jar.has(LATER_COOKIE);
  return (
    <div className="lg:flex">
      <script nonce={sent.get("x-nonce") ?? undefined} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: LAUNCH }} />
      <Stay version={process.env.VERCEL_DEPLOYMENT_ID ?? "local"} />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:bg-brand focus:p-3 focus:text-ground">Skip to content</a>
      <Nav />
      <div className="min-w-0 flex-1">
        <main id="main" className="mx-auto max-w-[76rem] px-4 pb-10 pt-2 lg:px-10 lg:pt-10"><FaceOffer show={offer} name={unlockName(sent.get("user-agent"))} later={LATER_COOKIE} />{children}</main>
        <footer className="mx-auto flex max-w-[76rem] flex-wrap gap-x-5 gap-y-1 px-5 pb-36 pt-4 text-xs text-soft lg:px-10 lg:pb-12">
          <p>Research to help you decide, not financial advice. Prices and recent figures come from Yahoo Finance, which is free but unofficial, so check important ones.</p>
          <Link href="/privacy" className="underline underline-offset-4">Privacy</Link><Link href="/terms" className="underline underline-offset-4">Terms</Link>
        </footer>
      </div>
    </div>
  );
}
