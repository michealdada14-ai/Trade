"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { read, visits, write } from "@/lib/browser-store";
import { GROUPS, SECTIONS } from "@/lib/sections";
import { Logo } from "./logo";

function Links({ onPick }: { onPick?: () => void }) {
  const path = usePathname();
  return GROUPS.map((group) => (
    <div key={group} className="mb-5">
      <p className="px-3 pb-1 text-xs text-soft">{group}</p>
      <ul>
        {SECTIONS.filter((s) => s.group === group).map((s) => {
          const here = s.path === "/" ? path === "/" : path.startsWith(s.path);
          return (
            <li key={s.path}>
              <Link href={s.path} onClick={onPick} aria-current={here ? "page" : undefined}
                className={`flex min-h-10 items-center border-l-2 px-3 text-sm hover:bg-raised ${here ? "border-brand bg-raised" : "border-transparent"} ${s.phase ? "text-soft" : ""}`}>
                {s.name}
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
  return (
    <>
      <nav aria-label="Main" className="sticky top-0 hidden h-dvh w-56 shrink-0 overflow-y-auto border-r border-line bg-panel lg:block">
        <Link href="/" className="flex h-16 items-center px-4"><Logo /></Link>
        <Links />
      </nav>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-ground px-4 lg:hidden">
        <Link href="/" className="flex min-h-11 items-center"><Logo /></Link>
        <button type="button" onClick={() => menu.current?.showModal()} className="min-h-11 px-3 text-sm font-semibold">Menu</button>
      </header>
      <dialog ref={menu} aria-label="Menu" onClick={(e) => e.target === menu.current && close()}
        className="m-0 ml-auto h-dvh max-h-none w-72 overflow-y-auto border-l border-line bg-panel text-ink backdrop:bg-black/60">
        <div className="flex h-14 items-center justify-end px-4"><button type="button" onClick={close} className="min-h-11 px-3 text-sm font-semibold">Close</button></div>
        <nav aria-label="Main"><Links onPick={close} /></nav>
      </dialog>
    </>
  );
}
