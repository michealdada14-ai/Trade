import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead, Panel } from "@/components/ui";
import { SECTIONS } from "@/lib/sections";

type Props = { params: Promise<{ section: string }> };
const find = async (params: Props["params"]) => {
  const path = `/${(await params).section}`;
  return SECTIONS.find((s) => s.path === path && s.phase);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await find(params))?.name ?? "Page not found" };
}

/** Sections that aren't built yet say so, rather than showing something that looks finished. */
export default async function Planned({ params }: Props) {
  const section = await find(params);
  if (!section) notFound();
  return (
    <>
      <PageHead title={section.name}>{section.intro}</PageHead>
      <Panel title={`Not built yet: planned for Phase ${section.phase}`} className="max-w-2xl">
        <ul className="list-disc space-y-2 py-4 pl-9 pr-4 marker:text-brand">{section.planned?.map((p) => <li key={p}>{p}</li>)}</ul>
      </Panel>
      <Link href="/analyse" className="button mt-6">Analyse a company</Link>
    </>
  );
}
