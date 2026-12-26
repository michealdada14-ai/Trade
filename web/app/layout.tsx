import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import { connection } from "next/server";
import { CookieNotice } from "@/components/cookie-notice";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree" });
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage" });

const site = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const metadata: Metadata = {
  metadataBase: new URL(site ? `https://${site}` : "http://localhost:3000"),
  title: { default: "White Lotus", template: "%s · White Lotus" },
  description: "Private long-term investment research.",
  robots: { index: false, follow: false },
  other: { "apple-mobile-web-app-capable": "yes" }, // Next only writes the newer name, which some iPhones ignore
  appleWebApp: { title: "White Lotus", statusBarStyle: "black" },
  openGraph: { title: "White Lotus", description: "Private long-term investment research.", type: "website" },
};
export const viewport: Viewport = { themeColor: "#121213", viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection(); // every page is built per visit, so the security code in each response is unique
  return (
    <html lang="en-GB" className={`${figtree.variable} ${bricolage.variable}`}>
      <body>{children}<CookieNotice /></body>
    </html>
  );
}
