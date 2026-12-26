"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

/** Draws one highlight behind whichever child is current, and springs it across when that changes. Children need `relative` to sit above it. */
export function Glide({ children, className = "", pill }: { children: React.ReactNode; className?: string; pill: string }) {
  const box = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLSpanElement>(null);
  const place = (slide: boolean) => {
    const at = box.current?.querySelector<HTMLElement>('[aria-current], [aria-pressed="true"]');
    const el = mark.current;
    if (!el || !box.current) return;
    if (!at) { delete el.dataset.on; delete el.dataset.moving; box.current.dataset.ready = ""; return; }
    if (!at.offsetWidth) return; // hidden at this screen size
    let [x, y] = [0, 0]; // added up from the layout, so a page that's still animating in doesn't throw it off
    for (let n: HTMLElement | null = at; n && n !== box.current; n = n.offsetParent as HTMLElement | null) { x += n.offsetLeft; y += n.offsetTop; }
    box.current.dataset.ready = "";
    const to = { width: `${at.offsetWidth}px`, height: `${at.offsetHeight}px`, translate: `${x}px ${y}px` };
    if (el.dataset.on !== undefined && el.dataset.at === JSON.stringify(to)) return;
    if (!slide) { delete el.dataset.on; delete el.dataset.moving; }
    el.dataset.at = JSON.stringify(to);
    Object.assign(el.style, to);
    if (el.dataset.on === undefined) { el.dataset.on = ""; void el.offsetWidth; el.dataset.moving = ""; } // no slide the first time, or when only the layout shifted
  };
  useLayoutEffect(() => place(true));
  useEffect(() => {
    const watch = new ResizeObserver(() => place(false));
    if (box.current) [box.current, ...box.current.querySelectorAll("a, button")].forEach((el) => watch.observe(el)); // labels change size when the font arrives
    return () => watch.disconnect();
  }, []);
  return <div ref={box} className={`glide relative ${className}`} data-tone={pill.includes("bg-ink") ? "ink" : "raised"}><span ref={mark} aria-hidden="true" className={`glide-pill ${pill}`} />{children}</div>;
}
