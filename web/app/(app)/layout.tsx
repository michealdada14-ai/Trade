import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Nav } from "@/components/nav";
import { COOKIE, tokenIsValid } from "@/lib/auth/session";
import { data } from "@/lib/data";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // proxy.ts already checks this. Checking twice means one mistake can't expose the site.
  if (!tokenIsValid((await cookies()).get(COOKIE)?.value)) redirect("/login");
  return (
    <div className="lg:flex">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:bg-brand focus:p-3 focus:text-ground">Skip to content</a>
      <Nav />
      <div className="min-w-0 flex-1">
        {data.isSample && <aside aria-label="About this data" className="border-b border-line bg-raised px-4 py-2 text-sm lg:px-8">Sample data. These companies, prices and holdings are invented.</aside>}
        <main id="main" className="mx-auto max-w-6xl px-4 py-6 lg:px-8 lg:py-8">{children}</main>
        <footer className="mx-auto flex max-w-6xl flex-wrap gap-x-5 gap-y-1 border-t border-line px-4 pb-28 pt-5 text-sm text-soft lg:px-8">
          <p>Research to help you decide, not financial advice.</p>
          <Link href="/privacy" className="underline underline-offset-4">Privacy</Link><Link href="/terms" className="underline underline-offset-4">Terms</Link>
        </footer>
      </div>
    </div>
  );
}
