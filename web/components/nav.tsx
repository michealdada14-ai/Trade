"use client";

import { Activity, ArrowLeftRight, Bell, Bookmark, CalendarCheck, ChartSpline, Compass, Filter, HeartPulse, House, Lightbulb, type LucideIcon, MessageCircleQuestion, Menu, Newspaper, NotebookPen, Radar, Scale, Search, Settings, Sprout, Target, TriangleAlert, Wallet, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import { read, visits, write } from "@/lib/browser-store";
import { GROUPS, SECTIONS } from "@/lib/sections";
import { Back } from "./back";
import { Glide } from "./glide";
import { Logo } from "./logo";

const ICONS: Record<string, LucideIcon> = {
  "/": House, "/checkin": CalendarCheck, "/finds": Radar, "/news": Newspaper, "/alerts": Bell, "/analyse": Search, "/health": HeartPulse, "/valuation": Scale, "/forecasts": ChartSpline, "/risks": TriangleAlert, "/compare": ArrowLeftRight,
  "/analyst": MessageCircleQuestion, "/screener": Filter, "/watchlist": Bookmark, "/portfolio": Wallet, "/suggestions": Lightbulb, "/plan": Sprout, "/reasons": NotebookPen, "/record": Target, "/activity": Activity, "/settings": Settings,
};
/** The four pages a thumb can always reach on a phone. Everything else is in the menu. */
const DOCK = [["/", "Home"], ["/portfolio", "Portfolio"], ["/analyse", "Analyse"], ["/suggestions", "Ideas"]] as const;

const isHere = (path: string, at: string) => (at === "/" ? path === "/" : path === at || path.startsWith(`${at}/`));

function Links({ path, onPick, tiles = false }: { path: string; onPick?: () => void; tiles?: boolean }) {
  return GROUPS.map((group) => (
    <div key={group} className="mb-6">
      <p className="px-3 pb-2 text-xs text-soft">{group}</p>
      <ul className={tiles ? "grid grid-cols-2 gap-2" : "space-y-0.5"}>
        {SECTIONS.filter((s) => s.group === group).map((s) => {
          const Icon = ICONS[s.path] ?? Compass;
          const here = isHere(path, s.path);
          return (
            <li key={s.path}>
              <Link href={s.path} onClick={onPick} aria-current={here ? "page" : undefined}
                className={`press relative flex items-center gap-3 rounded-xl px-3 text-sm ${tiles ? "min-h-12 bg-raised aria-[current]:bg-ink aria-[current]:text-ground" : `min-h-9 ${here ? "text-ink" : "text-soft hover:text-ink"}`}`}>
                <Icon aria-hidden="true" size={18} strokeWidth={1.5} className="shrink-0" />{s.name}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  ));
}

export function Nav() {
  const menu = useRef<HTMLDialogElement>(null);
  const path = usePathname();
  useEffect(() => {
    const seen = visits(read("visits"));
    const name = SECTIONS.find((s) => s.path !== "/" && path.startsWith(s.path))?.name ?? "Dashboard";
    write("visits", JSON.stringify({ ...seen, [name]: (seen[name] ?? 0) + 1 }));
  }, [path]);
  const close = () => menu.current?.close();
  const item = "press relative flex min-h-14 flex-1 flex-col items-center justify-center gap-1 rounded-2xl text-xs";
  return (
    <>
      <nav aria-label="Main" className="sticky top-0 hidden h-dvh w-60 shrink-0 overflow-y-auto border-r border-line px-3 lg:block">
        <Link href="/" className="mb-4 flex h-18 items-center px-3"><Logo /></Link>
        <Glide pill="rounded-xl bg-raised"><Links path={path} /></Glide>
      </nav>
      <header className="sticky top-0 z-20 bg-ground lg:hidden" style={{ paddingTop: "env(safe-area-inset-top)" }}><div className="flex h-16 items-center justify-between px-5"><Suspense><Back /></Suspense><Link href="/" className="flex min-h-11 items-center"><Logo /></Link></div></header>
      <nav aria-label="Quick" className="dock fixed inset-x-3 z-30 mx-auto max-w-md lg:hidden" style={{ bottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}>
        <Glide pill="rounded-2xl bg-ink" className="flex rounded-3xl border border-line bg-raised p-1.5 shadow-2xl shadow-black/60">
          {DOCK.map(([to, name]) => { const Icon = ICONS[to] ?? Compass; const here = isHere(path, to); return (
            <Link key={to} href={to} aria-current={here ? "page" : undefined} className={`${item} ${here ? "text-ground" : "text-soft"}`}><Icon aria-hidden="true" size={20} strokeWidth={1.75} />{name}</Link>); })}
          <button type="button" onClick={() => menu.current?.showModal()} className={`${item} cursor-pointer text-soft`}><Menu aria-hidden="true" size={20} strokeWidth={1.75} />Menu</button>
        </Glide>
      </nav>
      <dialog ref={menu} aria-label="Menu" onClick={(e) => e.target === menu.current && close()}
        className="sheet mx-auto mb-0 mt-auto max-h-[88dvh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-t-[2rem] bg-panel px-4 pb-10 text-ink">
        <div className="sticky top-0 z-10 flex items-center justify-between bg-panel py-4 pl-3"><p className="font-display text-xl font-medium">Menu</p><button type="button" onClick={close} aria-label="Close" className="press flex size-11 cursor-pointer items-center justify-center rounded-2xl bg-raised"><X aria-hidden="true" size={18} strokeWidth={1.75} /></button></div>
        <nav aria-label="All pages"><Links path={path} onPick={close} tiles /></nav>
      </dialog>
    </>
  );
}
