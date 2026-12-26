import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { BackupTools } from "@/components/backup";
import { FaceKeys, FaceSetup } from "@/components/face-setup";
import { TopUp } from "@/components/top-up";
import { Usage } from "@/components/usage";
import { PageHead, Panel } from "@/components/ui";
import { logout } from "@/lib/auth/actions";
import { unlockName } from "@/lib/auth/device";
import { KNOWN_COOKIE, readKeys, siteFrom } from "@/lib/auth/passkeys";
import { COOKIE, isRecent } from "@/lib/auth/session";
import { AWAY_SECONDS } from "@/lib/auth/lock";
import { analystOn, monthlyLimit } from "@/lib/analyst";
import { isLinked, loadBroker, TROUBLE } from "@/lib/broker";
import { data } from "@/lib/data";
import { day } from "@/lib/format";
import { canSave } from "@/lib/store";

export const metadata: Metadata = { title: "Settings" };

export default async function Settings() {
  const sent = await headers();
  const name = unlockName(sent.get("user-agent"));
  const host = siteFrom(sent)?.host;
  const jar = await cookies();
  const [broker, keys] = await Promise.all([loadBroker(), readKeys().catch(() => null)]);
  const on = keys?.some((k) => k.host === host && k.id === jar.get(KNOWN_COOKIE)?.value) ?? false;
  return (
    <>
      <PageHead title="Settings" />
      <div className="grid max-w-4xl gap-4 md:grid-cols-2">
        <Panel title="Access">
          <div className="space-y-4 p-5">
            <p>The site locks {AWAY_SECONDS} seconds after you leave it, and straight away if you close the home-screen app. If you lose a device, change <code className="num text-sm">APP_PASSWORD</code> in Vercel and redeploy.</p>
            <form action={logout}><button className="button-quiet">Log out</button></form>
          </div>
        </Panel>
        <Panel title={name === "Face ID" ? "Face ID login" : "Passkey login"} note={on ? "On for this device" : "Off for this device"}>
          <div className="space-y-4 p-5">
            {keys === null ? <p role="alert" className="text-loss">Your saved devices didn&apos;t load. Try again in a moment.</p> : <>
              {keys.length > 0 && <FaceKeys keys={keys.map((k) => ({ id: k.id, name: k.name, about: `Added ${day(k.added)}${k.used ? `, last used ${day(k.used)}` : ""}${k.host === host ? "" : `, for ${k.host}`}` }))} />}
              {!canSave() ? <p>This needs private storage, which isn&apos;t set up.</p> : on ? <p className="text-sm text-soft">If it stops working, remove it here, then turn it on again. To add another device, log in on it.</p> : <FaceSetup name={name} recent={isRecent(jar.get(COOKIE)?.value)} />}
            </>}
            <p className="text-sm text-soft">Your password still works. {name === "Face ID" ? "Your iPhone accepts its passcode if Face ID fails, so keep that private." : "Your device may accept its PIN instead, so keep that private."} Changing the site&apos;s password turns this off everywhere.</p>
          </div>
        </Panel>
        <Panel title="Services in use" className="md:col-span-2">
          <dl className="grid grid-cols-[1fr_auto] gap-y-2 p-5"><dt>Financial data</dt><dd>{data.name}</dd><dt>Your holdings</dt><dd>{isLinked() ? "Trading 212, view only" : "Private Vercel storage"}</dd><dt>Claude AI</dt><dd>{analystOn() ? `On, up to $${monthlyLimit().toFixed(2)} a month` : "Off"}</dd><dt>Database</dt><dd>Off</dd><dt>Paid services</dt><dd>{analystOn() ? "Claude AI only" : "None"}</dd></dl>
          {analystOn() && <TopUp className="border-t border-line p-5" />}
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
        {canSave() && <Panel title="Backup" className="md:col-span-2"><BackupTools /></Panel>}
        <Panel title="Your page visits" note="Stored in this browser only" className="md:col-span-2"><Usage /></Panel>
      </div>
    </>
  );
}
