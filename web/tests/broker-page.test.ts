import { describe, expect, it } from "vitest";
import { brokerPage } from "@/lib/broker-page";

describe("links to Trading 212", () => {
  const base = "https://www.trading212.com/trading-instruments/invest/";
  it.each([["NVDA", "NVDA.US"], ["BME.L", "BME.GB"], ["VUAG.L", "VUAG.GB"], ["BRK-B", "BRK.B.US"], ["3IN.L", "3IN.GB"]])("%s opens %s", (ticker, page) => expect(brokerPage(ticker)).toBe(base + page));
  it.each(["BT-A.L", "SAP.DE", "^GSPC", "GBPUSD=X", "", "nvda", "A/../../login", "javascript:x"])("leaves %j as plain text", (ticker) => expect(brokerPage(ticker)).toBeNull());
});
