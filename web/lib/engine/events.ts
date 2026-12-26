import type { Story } from "@/lib/data/types";

/** Politics, people and legal news: what happened, and what it means for someone new to investing. No network calls here. */
export const TOPICS = {
  politics: ["Politics", "Governments can change what a company may sell, where, and at what tax or cost. Ask how much of its sales the decision touches, and whether it's a proposal or already law. Many proposals never happen."],
  leadership: ["Leadership", "The person in charge decides where the money goes. A planned handover is usually fine. A sudden exit adds uncertainty, so look for who takes over, whether a reason was given, and whether the plans change."],
  legal: ["Legal", "Cases and investigations can end in fines or force a company to change how it works, but most take years and many come to little. Compare any amount with its yearly profit to see if it matters."],
  company: ["Company", ""],
} as const;
export type Topic = keyof typeof TOPICS;
/** `official` came from the company's own filing, `checked` was read and written up by hand, and `headline` is somebody else's words. */
export type Happening = { date: string; topic: Topic; title: string; detail?: string; means: string; source: string; url: string; from: "official" | "checked" | "headline"; big?: boolean };

/** Law firms advertise for clients under almost every company's name, so these aren't news about the company. */
const ADVERT = /\b(shareholder|investor|class action) (alert|notice|deadline)|\blaw (firm|offices?)\b|reminds (investors|shareholders)|lead plaintiff|encourages .*investors/i;
const LEGAL = /\b(lawsuits?|sues?|sued|suing|courts?|judge|jury|settle[sd]?|settlement|prob(e|es|ed)|investigat\w+|antitrust|fined|class action|indict\w*|criminal charges|charged with|subpoena\w*|watchdog)\b/i;
const POLITICS = /\b(tariffs?|export (controls?|bans?|curbs?|rules?|licen[cs]es?|restrictions?)|sanctions?|trump|white house|congress|senat\w+|parliament|governments?|ministers?|beijing|china|chinese|taiwan\w*|geopolit\w+|trade war|national security|regulat(or|ors|ion|ions)|pentagon|windfall tax|elections?|nationali[sz]\w+|embargo)\b/i;
const ROLE = /\b(ceo|cfo|chief (executive|financial)\w*|chair(man|woman|person)?|founder|board( of directors)?|president and)\b/i;
const MOVE = /\b(resign\w*|step(s|ped|ping)? (down|aside|back)|depart\w*|quits?|leav(es|ing)|retir\w+|oust\w*|fired|sacked|replac\w+|succe(ed|eds|ssor|ssion)|reinstat\w*|appoint\w*|names|named|interim|new (ceo|cfo|chair\w*|boss))\b/i;

export function topicOf(title: string): Exclude<Topic, "company"> | null {
  if (ADVERT.test(title)) return null;
  if (ROLE.test(title) && MOVE.test(title)) return /\b(former|ex-)/i.test(title) ? null : // usually another company hiring someone who once worked here
    "leadership";
  if (LEGAL.test(title)) return "legal";
  return POLITICS.test(title) ? "politics" : null;
}

export const fromHeadlines = (stories: Story[]): Happening[] => stories.flatMap((s) => {
  const topic = topicOf(s.title);
  return topic ? [{ date: s.date, topic, title: s.title, means: TOPICS[topic][1], source: s.source, url: s.url, from: "headline" as const }] : [];
});

/** US companies must report big events within days, under these numbers. Most important first, because one notice can carry several. */
const ITEMS: [string, Topic, string, string, boolean][] = [
  ["1.03", "legal", "Bankruptcy or receivership", "It can't pay what it owes. Lenders are paid first, and shareholders often get little or nothing.", true],
  ["4.02", "legal", "Its past accounts can't be relied on", "It has found mistakes in figures it already published. Treat its past results, and this site's scores for it, with caution until they're corrected.", true],
  ["3.01", "company", "Notice about its stock exchange listing", "It may have broken an exchange rule, such as the price being too low, or be moving to another exchange. If a share is removed, it becomes much harder to sell.", true],
  ["5.01", "company", "Control of the company changed", "Someone new can now decide its direction. Check who they are and whether your shares are being bought out.", true],
  ["1.05", "company", "A serious cyber attack", "Hackers got in and the company thinks it could matter to investors. Look for lost sales, repair costs and customers leaving.", true],
  ["4.01", "company", "Changed its auditor", "The auditor is the outside firm that checks the accounts. Changes are often routine. A disagreement, or several changes in a few years, is a warning sign.", true],
  ["5.02", "leadership", "Change to its directors, top managers or their pay", "This notice covers anything from the boss leaving to a new director or a pay deal, so open it to see which. A sudden exit at the top matters most. A new director or pay plan rarely changes the business.", true],
  ["2.06", "company", "Wrote down the value of something it owns", "It has admitted something is worth less than it paid. No cash leaves now, but it suggests money was poorly spent before.", true],
  ["2.05", "company", "Closing or cutting part of the business", "This often means job cuts. It costs money now to save money later. Ask whether it's trimming waste or shrinking because customers are leaving.", true],
  ["1.02", "company", "An important contract ended early", "Find out who it was with. Losing a big customer or lender can hurt, while ending an old loan can be good news.", true],
  ["2.01", "company", "Finished buying or selling a business", "Big purchases often cost more than they bring in. Check what it paid and whether it borrowed to do it.", false],
  ["3.02", "company", "Sold new shares privately", "New shares bring in cash but make your slice of the company smaller. It matters most if it keeps happening.", false],
  ["3.03", "company", "Changed shareholders' rights", "This can be a merger of its shares, or a change to voting. Open it to see what changes for the shares you hold.", false],
  ["2.03", "company", "Took on a large debt", "It has borrowed or promised to pay a large sum. That's fine if it earns more than the interest costs.", false],
  ["1.01", "company", "Signed an important agreement", "This could be a big customer, a loan or a partnership. Check the size against its yearly sales before getting excited.", false],
];
export const NOTICE_TITLES = ITEMS.map(([, , title]) => title);

/** Reads the US regulator's list of filings. Kept to the 18 months before `today`, and to notices that say something. */
export function parseNotices(json: unknown, number: string, today: string): Happening[] {
  const f = (json as { filings?: { recent?: Record<string, unknown[]> } } | null)?.filings?.recent;
  if (!f) return [];
  const since = new Date(Date.parse(today) - 548 * 86_400_000).toISOString().slice(0, 10);
  const cell = (name: string, i: number) => String(f[name]?.[i] ?? "");
  return (f.form ?? []).flatMap((form, i): Happening[] => {
    const [date, id, page] = [cell("filingDate", i), cell("accessionNumber", i), cell("primaryDocument", i)];
    if (form !== "8-K" || date < since || !/^[\d-]+$/.test(id) || !/^[\w./-]+$/.test(page)) return [];
    const items = cell("items", i).split(",");
    const [first, second] = ITEMS.filter(([item]) => items.includes(item));
    if (!first) return [];
    const [, topic, title, means, big] = first;
    return [{ date, topic, title, means, big, detail: second ? `The same notice also says: ${second[2].toLowerCase()}.` : undefined, source: "Official US filing", url: `https://www.sec.gov/Archives/edgar/data/${Number(number)}/${id.replaceAll("-", "")}/${page}`, from: "official" }];
  });
}

/** Major events read at the source and explained by hand, because an official notice doesn't say what happened. Only what the company itself stated. */
export const CHECKED: Record<string, Happening[]> = {
  NVDA: [
    { date: "2026-11-23", topic: "leadership", big: true, from: "checked", source: "Nvidia's statement", url: "https://www.sec.gov/Archives/edgar/data/0001045810/000104581026000090/nov23pressrelease.htm",
      title: "Jensen Huang returned as chief executive",
      detail: "Nvidia's board voted unanimously to bring Huang back as president, chief executive and a director. At that date, independent directors were investigating reports that a foreign intelligence effort had targeted Huang, who supported the investigation. Nvidia also set up a national security and export control committee. Colette Kress went back to being finance chief only.",
      means: "The founder who built the company is running it again, which removes the biggest question: who's in charge? Two risks remain. The investigation could still bring bad news, and Nvidia depends heavily on one person. Its sales also depend on what the US government lets it sell abroad, so watch for the investigation's result and any new export rules." },
    { date: "2026-11-12", topic: "leadership", big: true, from: "checked", source: "Nvidia's statement", url: "https://www.sec.gov/Archives/edgar/data/0001045810/000104581026000082/nvidiaannouncesceotransiti.htm",
      title: "Jensen Huang resigned as chief executive",
      detail: "Huang left as president, chief executive and a director, with immediate effect. Nvidia's announcement gave no reason. Colette Kress, the finance chief, became interim chief executive. This was reversed 11 days later.",
      means: "Losing a founder overnight, with no reason given, is one of the most unsettling things that can happen to a company. The products and customers don't vanish, but nobody knows whether the plans will change. For a long-term investor the question is whether the business can do well without that person." },
  ],
};

/** Newest first. A hand-checked event replaces the unexplained notice filed the same day, and repeated headlines appear once. */
export function combine(checked: Happening[], notices: Happening[], headlines: Happening[]): Happening[] {
  const known = new Set(checked.map((c) => c.date));
  const all = [...checked, ...notices.filter((n) => !(n.topic === "leadership" && known.has(n.date))), ...headlines];
  return [...new Map(all.map((h) => [h.from === "headline" ? h.title.toLowerCase() : h.url, h])).values()].sort((a, b) => b.date.localeCompare(a.date));
}

/** Headlines drop off the news service within days, so important ones are kept for a year. Returns the same list when nothing is new. */
export function keep(old: Happening[], fresh: Happening[], today: string): Happening[] {
  const since = new Date(Date.parse(today) - 365 * 86_400_000).toISOString().slice(0, 10);
  const extra = fresh.filter((f) => !old.some((o) => o.title === f.title || o.url === f.url));
  return extra.length ? [...extra, ...old].filter((h) => h.date >= since).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 60) : old;
}

/** Political pressures that come with each line of work. General knowledge, not news, and the page says so. First match wins. */
const EXPOSED: [RegExp, [string, string][]][] = [
  [/semiconductor/i, [["Limits on selling abroad", "Governments, above all the US, restrict which chips can be sold to China and others. A rule change can wipe out a whole market overnight."], ["Reliance on Taiwan", "Most of the world's advanced chips are made there. Conflict or a blockade would hit supply for nearly everyone."], ["Tariffs and subsidies", "Governments tax imported chips and pay companies to build factories at home, which changes costs in both directions."]]],
  [/aerospace|defen[cs]e/i, [["Government budgets", "Much of the money comes from governments. A new leader or a budget cut can cancel a programme that made up a big part of sales."], ["Contract awards", "Winning or losing one contract can move a small company's shares sharply. Delays are common."], ["Limits on selling abroad", "Rockets, satellites and weapons need permission to be sold to other countries."]]],
  [/gold|silver|copper|steel|aluminum|metals|mining|uranium/i, [["Host countries", "Mines can't be moved. A government can raise its tax, demand a share or refuse a permit once the money is spent."], ["Demand from China", "China buys a large part of the world's metals, so its building plans and trade disputes affect prices."], ["Environment and local people", "Protests or stricter rules can delay a mine for years."]]],
  [/oil|gas(?!tro)|coal/i, [["Windfall taxes", "Governments often add extra tax when energy prices jump, as the UK has done."], ["Wars and sanctions", "Conflict can lift prices or cut off a country's supply. It can help or hurt depending on where the company works."], ["Climate rules", "Tighter rules can raise costs or leave some fields unused."]]],
  [/bank|capital markets|credit|insurance|asset management|financial/i, [["Interest rates", "Central banks set rates, which decide how much lenders earn. Falling rates often squeeze profits."], ["Rules and compensation", "Regulators decide how much spare money it must hold, and can order it to repay customers for past mis-selling."], ["Special taxes", "Banks are an easy target when a government needs money."]]],
  [/drug|biotech|medical|health/i, [["Drug and treatment prices", "Governments are often the biggest buyer and can force prices down."], ["Approvals", "A regulator's yes or no can decide whether years of spending pay off."]]],
  [/utilit|water/i, [["Price limits", "A regulator decides how much it can charge customers and what profit is fair."], ["Public ownership", "Politicians sometimes call for water, power or rail to be taken over by the state."]]],
  [/tobacco|gambling|casino|brew|wine|beverages/i, [["Taxes and bans", "Governments raise taxes on these products and limit advertising, or ban some of them outright."]]],
  [/auto/i, [["Tariffs", "Cars and parts cross many borders, so import taxes add up quickly."], ["Electric car rules", "Targets and subsidies change with each government, which can leave a carmaker with the wrong models."]]],
  [/internet|software|computer|electronic|telecom|communication|information technology/i, [["Competition cases", "The US, EU and UK are all examining how large technology companies use their size. They can fine them or force changes."], ["Privacy and AI rules", "New laws on data and artificial intelligence can raise costs or block a product."], ["Trade disputes", "Limits on chips, equipment or data between the US and China can affect supply and sales."]]],
  [/retail|stores|grocery|apparel|restaurant|packaged|household|food|leisure|travel|lodging|airline/i, [["Wages and staff taxes", "These businesses employ many people, so a higher minimum wage or employer tax cuts straight into thin profits."], ["Tariffs", "Many goods are made abroad. Import taxes either raise prices for shoppers or lower profit."]]],
  [/construction|building|residential|real estate|reit/i, [["Planning rules", "Governments decide what can be built, and how fast permission comes."], ["Help for buyers", "Housing schemes and property taxes can lift or sink demand."]]],
];
const GENERAL: [string, string][] = [["Taxes", "A higher company tax leaves less profit for shareholders."], ["Trade disputes", "Import taxes and bans matter most if it buys or sells a lot abroad."], ["New rules", "Laws on safety, staff or the environment can add costs, though rivals usually face them too."]];
export const exposures = (industry: string | null, sector: string | null) => EXPOSED.find(([match]) => match.test(industry ?? "") )?.[1] ?? EXPOSED.find(([match]) => match.test(sector ?? ""))?.[1] ?? GENERAL;
