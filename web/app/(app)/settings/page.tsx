import type { Metadata } from "next";
import { Usage } from "@/components/usage";
import { PageHead, Panel } from "@/components/ui";
import { logout } from "@/lib/auth/actions";
import { SESSION_DAYS } from "@/lib/auth/session";
import { data } from "@/lib/data";

export const metadata: Metadata = { title: "Settings" };

export default function Settings() {
  return (
    <>
      <PageHead title="Settings" />
      <div className="grid max-w-4xl gap-4 md:grid-cols-2">
        <Panel title="Access">
          <div className="space-y-4 p-4">
            <p>You stay logged in for {SESSION_DAYS} days. To log out every device, change <code className="num text-sm">APP_PASSWORD</code> in Vercel and redeploy.</p>
            <form action={logout}><button className="button">Log out</button></form>
          </div>
        </Panel>
        <Panel title="Services in use">
          <dl className="grid grid-cols-[1fr_auto] gap-y-2 p-4"><dt>Financial data</dt><dd>{data.name}</dd><dt>Your holdings</dt><dd>Private Vercel storage</dd><dt>Claude AI</dt><dd>Off</dd><dt>Database</dt><dd>Off</dd><dt>Paid services</dt><dd>None</dd></dl>
        </Panel>
        <Panel title="Your page visits" note="Stored in this browser only" className="md:col-span-2"><Usage /></Panel>
      </div>
    </>
  );
}
