import Link from "next/link";
import { notFound } from "next/navigation";
import { EventList } from "@/components/event-list";
import { Panel } from "@/components/ui";
import { type CompanyParams, companyTitle, findCompany } from "@/lib/company";
import { exposures } from "@/lib/engine/events";
import { loadEvents } from "@/lib/events";

export const generateMetadata = (props: CompanyParams) => companyTitle(props, "politics and people");

export default async function Events({ params }: CompanyParams) {
  const company = await findCompany((await params).ticker);
  if (!company || company.kind === "Fund") notFound();
  const [found] = await loadEvents([company]);
  const { industry, sector } = company.profile;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[1.6fr_1fr]">
      <p className="max-w-3xl text-sm text-soft lg:col-span-2">Things the accounts can&apos;t show: governments, court cases and who runs the company. Prices often jump on this news and settle later, so ask one question: will it still matter in five years?</p>
      <Panel title="What's happened" note="Newest first"><EventList events={found?.events.slice(0, 25) ?? []} empty="Nothing found. That doesn't mean nothing has happened." failed={Boolean(found?.failed)} /></Panel>
      <div className="grid gap-4">
        <Panel title="Political pressures" note="General, not news">
          <p className="px-5 pt-4 text-sm text-soft">These usually come with {industry ? `this line of work (${industry})` : "being a large business"}, even when nothing is in the news.</p>
          <ul className="divide-y divide-line">{exposures(industry, sector).map(([name, text]) => <li key={name} className="px-5 py-3"><p className="font-medium">{name}</p><p className="mt-1 text-sm text-soft">{text}</p></li>)}</ul>
        </Panel>
        <div className="space-y-3 px-1 text-sm text-soft">
          <p>{found?.covered ? "Official notices go back 18 months. They're labelled by type, so open one to see exactly what happened." : "This company doesn't file the labelled US notices this site can read, so only headlines appear here. Check the investor news on its own website for official announcements."} Headlines are sorted by the words in them, so some may be wrongly sorted or missed.</p>
          <Link href={`/analyst?t=${company.ticker}`} className="button-quiet">Ask what it means</Link>
        </div>
      </div>
    </div>
  );
}
