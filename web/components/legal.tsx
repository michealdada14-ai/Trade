import Link from "next/link";
import { Logo } from "./logo";

export function Legal({ title, updated, sections }: { title: string; updated: string; sections: [heading: string, text: string][] }) {
  return (
    <main className="mx-auto max-w-2xl px-5 pb-32 pt-10">
      <Link href="/" className="mb-10 inline-flex min-h-11 items-center"><Logo /></Link>
      <h1>{title}</h1>
      <p className="mb-8 text-sm text-soft">Updated {updated}</p>
      {sections.map(([heading, text]) => <section key={heading} className="mb-6"><h2>{heading}</h2><p className="text-soft">{text}</p></section>)}
    </main>
  );
}
