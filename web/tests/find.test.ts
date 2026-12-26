import { describe, expect, it } from "vitest";
import type { Match } from "@/lib/data/types";
import { merge } from "@/lib/engine/find";

const m = (ticker: string, name: string, exchange = "LSE"): Match => ({ ticker, name, exchange, kind: "Company" });
const LONDON = [m("BP.L", "BP p.l.c."), m("BMY.L", "Bloomsbury Publishing Plc"), m("MKS.L", "Marks and Spencer Group plc"), m("BME.L", "B&M European Value Retail plc"), m("RR.L", "Rolls-Royce Holdings plc"), m("SBRY.L", "J Sainsbury plc"), m("MSI.L", "MS INTERNATIONAL plc")];

describe("search", () => {
  it.each([["B&M", "BME.L"], ["b & m", "BME.L"], ["B and M", "BME.L"], ["bme b&m", "BME.L"], ["BME", "BME.L"], ["bme.l", "BME.L"], ["M&S", "MKS.L"], ["marks & spencer", "MKS.L"], ["marks spencer", "MKS.L"], ["Sainsbury's", "SBRY.L"], ["sainsburys", "SBRY.L"], ["rolls royce", "RR.L"], ["Rolls-Royce", "RR.L"]])("%s finds %s first", (text, ticker) => expect(merge(text, LONDON, [])[0]?.ticker).toBe(ticker));
  it("finds nothing for nonsense", () => { expect(merge("zzqqxx", LONDON, [])).toEqual([]); expect(merge("&", LONDON, [])).toEqual([]); });
  it("puts London first when two companies share a ticker", () => expect(merge("bme", LONDON, [m("BME", "BlackRock Health Sciences Trust", "NYSE")])[0]?.ticker).toBe("BME.L"));
  it("keeps other results, with main markets before foreign copies", () => {
    expect(merge("tesla", LONDON, [m("TL0.F", "Tesla, Inc.", "Frankfurt"), m("TSLA", "Tesla, Inc.", "NASDAQ")]).map((x) => x.ticker)).toEqual(["TSLA", "TL0.F"]);
  });
});
