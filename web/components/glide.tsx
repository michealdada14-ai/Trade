"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

/** Draws one highlight behind whichever child is current, and springs it across when that changes. Children need `relative` to sit above it. */
export function Glide({ children, className = "", pill }: { children: React.ReactNode; className?: string; pill: string }) {
  const box = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLSpanElement>(null);
  const place = () => {
    const at = box.current?.querySelector<HTMLElement>('[aria-current], [aria-pressed="true"]');
    const el = mark.current;
    if (!el || !box.current) return;
    if (!at) { delete el.dataset.on; delete el.dataset.moving; box.current.dataset.ready = ""; return; }
    const a = at.getBoundingClientRect();
    const b = box.current.getBoundingClientRect();
    if (!a.width) return; // hidden at this screen size
    box.current.dataset.ready = "";
    el.style.width = `${at.offsetWidth}px`;
    el.style.height = `${at.offsetHeight}px`;
    el.style.translate = `${a.left - b.left}px ${a.top - b.top}px`;
    if (el.dataset.on === undefined) { el.dataset.on = ""; void el.offsetWidth; el.dataset.moving = ""; } // no slide the first time
  };
  useLayoutEffect(place);
  useEffect(() => {
    const watch = new ResizeObserver(place);
    if (box.current) watch.observe(box.current);
    return () => watch.disconnect();
  }, []);
  return <div ref={box} className={`glide relative ${className}`} data-tone={pill.includes("bg-ink") ? "ink" : "raised"}><span ref={mark} aria-hidden="true" className={`glide-pill ${pill}`} />{children}</div>;
}
