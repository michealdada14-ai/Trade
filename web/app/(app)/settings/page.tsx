import type { Metadata } from "next";
import { Usage } from "@/components/usage";
import { PageHead, Panel } from "@/components/ui";
import { logout } from "@/lib/auth/actions";
import { SESSION_DAYS } from "@/lib/auth/session";
import { analystOn, monthlyLimit } from "@/lib/analyst";
import { isLinked, loadBroker, TROUBLE } from "@/lib/broker";
import { data } from "@/lib/data";

export const metadata: Metadata = { title: "Settings" };

export default async function Settings() {
  const broker = await loadBroker();
  return (
    <>
      <PageHead title="Settings" />
      <div className="grid max-w-4xl gap-4 md:grid-cols-2">
        <Panel title="Access">
          <div className="space-y-4 p-5">
            <p>You stay logged in for {SESSION_DAYS} days. To log out every device, change <code className="num text-sm">APP_PASSWORD</code> in Vercel and redeploy.</p>
            <form action={logout}><button className="button-quiet">Log out</button></form>
          </div>
        </Panel>
        <Panel title="Services in use">
          <dl className="grid grid-cols-[1fr_auto] gap-y-2 p-5"><dt>Financial data</dt><dd>{data.name}</dd><dt>Your holdings</dt><dd>{isLinked() ? "Trading 212, view only" : "Private Vercel storage"}</dd><dt>Claude AI</dt><dd>{analystOn() ? `On, up to $${monthlyLimit().toFixed(2)} a month` : "Off"}</dd><dt>Database</dt><dd>Off</dd><dt>Paid services</dt><dd>{analystOn() ? "Claude AI only" : "None"}</dd></dl>
        </Panel>
        <Panel title="Trading 212" note={broker ? (broker.trouble ? "Problem" : "Linked") : "Not linked"} className="md:col-span-2">
          <div className="space-y-3 p-5">
            {broker?.trouble === null && <p>Linked. {broker.positions.length} holdings found{broker.cash === null ? ", but the key can't see your cash" : ""}.{broker.positions.some((p) => !p.ticker) && ` These couldn't be matched to market data: ${broker.positions.filter((p) => !p.ticker).map((p) => p.name).join(", ")}.`}</p>}
            {broker?.trouble && <p className="text-loss">{TROUBLE[broker.trouble]}</p>}
            {!broker && <><p>Link your account to see your real holdings, and have them update themselves.</p>
              <ol className="list-decimal space-y-1 pl-5"><li>In the Trading 212 app, open Settings, then API, and create a key.</li><li>Turn on account data, portfolio and the history permissions. Leave anything that places orders off.</li><li>In Vercel, add the two values as sensitive variables called <code className="num text-sm">T212_API_KEY</code> and <code className="num text-sm">T212_API_SECRET</code>, then redeploy.</li></ol></>}
            <p className="text-sm text-soft">This site can only read your account. It has no code for placing orders.</p>
          </div>
        </Panel>
        <Panel title="Your page visits" note="Stored in this browser only" className="md:col-span-2"><Usage /></Panel>
      </div>
    </>
  );
}
