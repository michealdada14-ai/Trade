"use client";

import { ChevronLeft } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { above, stepsBack, type Trail, visit } from "@/lib/trail";

let trail: Trail = [];
let wentBack = false;

/** The home-screen app has no browser buttons, so this stands in for them. */
export function Back() {
  const router = useRouter();
  const path = usePathname();
  const search = useSearchParams().toString();
  const url = search ? `${path}?${search}` : path;
  useEffect(() => {
    const onBack = () => { wentBack = true; };
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, []);
  useEffect(() => { trail = visit(trail, url, wentBack); wentBack = false; }, [url]);
  if (path === "/") return null;
  const go = () => { const steps = stepsBack(trail); if (steps) history.go(-steps); else router.push(above(url)); };
  return <button type="button" onClick={go} className="press -ml-3 flex min-h-11 cursor-pointer items-center gap-0.5 rounded-xl pl-1 pr-4 text-base"><ChevronLeft aria-hidden="true" size={24} strokeWidth={1.75} />Back</button>;
}
