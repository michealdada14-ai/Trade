import { cookies, headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Nav } from "@/components/nav";
import { Stay } from "@/components/stay";
import { LAUNCH } from "@/lib/auth/lock";
import { COOKIE, tokenIsValid } from "@/lib/auth/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // proxy.ts already checks this. Checking twice means one mistake can't expose the site.
  if (!tokenIsValid((await cookies()).get(COOKIE)?.value)) redirect("/login");
  return (
    <div className="lg:flex">
      <script nonce={(await headers()).get("x-nonce") ?? undefined} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: LAUNCH }} />
      <Stay version={process.env.VERCEL_DEPLOYMENT_ID ?? "local"} />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:bg-brand focus:p-3 focus:text-ground">Skip to content</a>
      <Nav />
      <div className="min-w-0 flex-1">
        <main id="main" className="mx-auto max-w-[76rem] px-4 pb-10 pt-2 lg:px-10 lg:pt-10">{children}</main>
        <footer className="mx-auto flex max-w-[76rem] flex-wrap gap-x-5 gap-y-1 px-5 pb-36 pt-4 text-xs text-soft lg:px-10 lg:pb-12">
          <p>Research to help you decide, not financial advice. Prices and recent figures come from Yahoo Finance, which is free but unofficial, so check important ones.</p>
          <Link href="/privacy" className="underline underline-offset-4">Privacy</Link><Link href="/terms" className="underline underline-offset-4">Terms</Link>
        </footer>
      </div>
    </div>
  );
}
