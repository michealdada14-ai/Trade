import type { Metadata } from "next";
import { Legal } from "@/components/legal";

export const metadata: Metadata = { title: "Privacy" };

export default function Privacy() {
  return <Legal title="Privacy" updated="26 December 2026" sections={[
    ["Who this site is for", "White Lotus is a private research tool used only by its owner. There are no public accounts and nobody else can sign up."],
    ["What it stores", "One cookie keeps the owner logged in while the site is open, and runs out within two minutes of leaving. Two others note when the site was left and that a login has just happened, so it knows when to lock. If Face ID or another passkey is used, one more remembers to offer it on that device, and another lasts up to five minutes while a login is checked. If the site locks while something is half typed, it's kept in that browser tab and put back after logging in. The browser also remembers that the cookie notice was closed, and counts which sections were opened. Those two stay in the browser."],
    ["Face ID", "Your face, fingerprint and passcode are checked by your own device and never sent here. The site only keeps a public key, the device's type and the dates it was added and last used. A public key can't be used to log in by itself."],
    ["Reasons, plan and track record", "What you write on My reasons, your usual amount, and the list of past suggestions are kept in the same private storage. None of it is sent to Claude or anyone else."],
    ["Holdings and watchlist", "These are kept in private storage on Vercel, not in the public code. Pressing a ticker opens that share on Trading 212, which can see which page you opened but not that you came from here. If Trading 212 is linked, holdings and cash are read from it with a view-only key and kept for up to a minute at a time. Trades, dividends and deposits are kept for up to an hour. Tickers and searches are sent to Yahoo Finance to fetch prices, but never amounts. For US-listed companies, the company's number is sent to the SEC, the US regulator, to fetch its accounts."],
    ["AI analyst", "When you press Ask, your question and the company's public figures and headlines are sent to Anthropic, which runs Claude. What you own is never included. Answers and their costs are kept in the same private storage. If you choose to ask in your own Claude app, the site only prepares the text, and nothing is sent until you paste it."],
    ["Price alerts", "If you turn on alerts, the site keeps the address your phone or browser gives it for notifications, a list of recent alerts, and each company's last scores and warnings, in the same private storage. Alerts travel through Apple, Google, Mozilla or Microsoft, whichever runs your device's notifications. They're encrypted on the way, and contain company names, prices, scores and how your shares did in percent, but never how many you own or what they're worth. A separate search looks for companies and funds every hour. Its results are kept in the same storage, and it never sends notifications."],
    ["Login attempts", "To slow down password guessing, the server briefly holds the internet address behind each failed login in memory, for about 15 minutes."],
    ["Hosting", "Vercel hosts the site and may keep standard server logs, which can include internet addresses."],
    ["What it doesn't do", "It has no advertising, third-party analytics or tracking, and no information is sold or shared for marketing."],
  ]} />;
}
