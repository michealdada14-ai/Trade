import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { connection } from "next/server";
import { CookieNotice } from "@/components/cookie-notice";
import "./globals.css";

const plex = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "600"], variable: "--font-plex" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-plex-mono" });

const site = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const metadata: Metadata = {
  metadataBase: new URL(site ? `https://${site}` : "http://localhost:3000"),
  title: { default: "Longview", template: "%s · Longview" },
  description: "Private long-term investment research.",
  robots: { index: false, follow: false },
  openGraph: { title: "Longview", description: "Private long-term investment research.", type: "website" },
};
export const viewport: Viewport = { themeColor: "#0d0f11" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection(); // every page is built per visit, so the security code in each response is unique
  return (
    <html lang="en-GB" className={`${plex.variable} ${mono.variable}`}>
      <body>{children}<CookieNotice /></body>
    </html>
  );
}
