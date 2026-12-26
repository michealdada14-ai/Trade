import { describe, expect, it } from "vitest";
import { newsName, parseNews } from "@/lib/data/yahoo-parse";
import { CHECKED, combine, exposures, fromHeadlines, type Happening, keep, NOTICE_TITLES, parseNotices, TOPICS, topicOf } from "@/lib/engine/events";

const headline = (title: string, date = "2026-12-20"): Happening => ({ date, topic: "politics", title, means: "m", source: "s", url: `https://x.com/${title}`, from: "headline" });

describe("politics, people and legal", () => {
  it("sorts headlines by what they're about", () => {
    expect(topicOf("Nvidia CEO Jensen Huang steps down")).toBe("leadership");
    expect(topicOf("Greggs names new chief executive")).toBe("leadership");
    expect(topicOf("Intuitive Machines Appoints David Keffer to Board of Directors")).toBe("leadership");
    expect(topicOf("US tightens export controls on Nvidia chips")).toBe("politics");
    expect(topicOf("Superior Court of Québec Approves Settlement of the Turquoise Hill Class Action")).toBe("legal");
  });
  it("leaves out ordinary news and law firm adverts", () => {
    for (const t of ["Michael Dell Wins CEO of the Year. The Last Winner's Stock Fell 47%", "Rio Tinto Increases Stake in McEwen Copper", "SHAREHOLDER ALERT: Smith Law Firm reminds investors of Nvidia lawsuit", "Havoc Appoints Former Intuitive Machines Executive as Chief Financial Officer", "Should You Sell Apple Stock Like Warren Buffett Did?"]) expect(topicOf(t), t).toBeNull();
    expect(fromHeadlines([{ title: "Nvidia sued", date: "2026-12-01", source: "P", url: "https://x.com", ticker: "NVDA" }])[0]?.means).toBe(TOPICS.legal[1]);
  });
  it("reads official notices, most important item first", () => {
    const recent = { form: ["8-K", "8-K", "10-Q", "8-K", "8-K"], filingDate: ["2026-12-09", "2026-11-17", "2026-11-18", "2020-01-01", "2026-08-01"], items: ["5.02", "2.02,9.01", "", "1.03", "1.01,3.01"], accessionNumber: ["0001045810-26-000100", "1-2-3", "1-2-4", "1-2-5", "1-2-6"], primaryDocument: ["a.htm", "b.htm", "c.htm", "d.htm", "e.htm"] };
    const found = parseNotices({ filings: { recent } }, "0001045810", "2026-12-26");
    expect(found.map((f) => f.date)).toEqual(["2026-12-09", "2026-08-01"]);
    expect(found[0]?.url).toBe("https://www.sec.gov/Archives/edgar/data/1045810/000104581026000100/a.htm");
    expect(found[1]).toMatchObject({ title: "Notice about its stock exchange listing", detail: "The same notice also says: signed an important agreement." });
    expect(parseNotices(null, "1", "2026-12-26")).toEqual([]);
    expect(new Set(NOTICE_TITLES).size).toBe(NOTICE_TITLES.length);
  });
  it("shows a checked event instead of the bare notice from that day", () => {
    const notice: Happening = { ...headline("Change"), date: "2026-11-12", topic: "leadership", from: "official" };
    const all = combine(CHECKED.NVDA ?? [], [notice], [headline("a"), headline("a")]);
    expect(all.map((e) => e.title)).toEqual(["a", "Jensen Huang returned as chief executive", "Jensen Huang resigned as chief executive"]);
    for (const e of Object.values(CHECKED).flat()) expect(e.url).toMatch(/^https:\/\/www\.sec\.gov\//);
  });
  it("keeps headlines for a year without repeats", () => {
    const old = [headline("a", "2025-01-01"), headline("b")];
    expect(keep(old, [headline("b")], "2026-12-26")).toBe(old);
    expect(keep(old, [headline("c")], "2026-12-26").map((h) => h.title)).toEqual(["c", "b"]);
  });
  it("knows the pressures on each kind of business", () => {
    expect(exposures("Semiconductors", "Technology")[0]?.[0]).toBe("Limits on selling abroad");
    expect(exposures("Other Industrial Metals & Mining", "Basic Materials")[0]?.[0]).toBe("Host countries");
    expect(exposures("Banks - Diversified", null)[0]?.[0]).toBe("Interest rates");
    expect(exposures(null, null)).toHaveLength(3);
  });
  it("finds news for London shares by name", () => {
    expect(["NVDA", "RIO.L", "TSCO.L", "BP.L", "LGEN.L", "BME.L", "SBRY.L", "HSBA.L"].map((t, i) => newsName(t, ["NVIDIA", "Rio Tinto Group", "Tesco PLC", "BP p.l.c.", "Legal & General Group Plc", "B&M European Value Retail S.A.", "J Sainsbury plc", "HSBC Holdings plc"][i] ?? ""))).toEqual([null, "Rio Tinto", "Tesco", "BP", "Legal & General", "B&M", "Sainsbury", "HSBC"]);
    const item = (title: string) => ({ title, link: `https://x.com/${title.length}`, providerPublishTime: 1798000000, publisher: "P" });
    expect(parseNews({ news: [item("Rio Tinto raises stake"), item("Barrio Tinto wines"), item("Rio carnival")] }, "RIO.L", "Rio Tinto Group").map((s) => s.title)).toEqual(["Rio Tinto raises stake"]);
  });
});
