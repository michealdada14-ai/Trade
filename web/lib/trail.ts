/** Where you've been since the site opened, so Back can skip a company's tabs and a page's filters. */
export type Trail = string[];

/** All of a company's tabs count as one place, and so does a page with different filters. */
export const placeOf = (url: string) => {
  const path = decodeURIComponent(url.split("?")[0] ?? "").toLowerCase();
  return path.startsWith("/analyse/") ? path.split("/").slice(0, 3).join("/") : path;
};

export function visit(trail: Trail, url: string, wentBack: boolean): Trail {
  if (trail.at(-1) === url) return trail;
  const at = wentBack ? trail.lastIndexOf(url) : -1;
  return at >= 0 ? trail.slice(0, at + 1) : [...trail, url];
}

/** How many steps back the last different place is, or 0 if there isn't one. */
export function stepsBack(trail: Trail): number {
  const here = placeOf(trail.at(-1) ?? "");
  const at = trail.findLastIndex((url) => placeOf(url) !== here);
  return at < 0 ? 0 : trail.length - 1 - at;
}
/** Used when the page was opened directly, such as after logging in again. */
export const above = (url: string) => (placeOf(url).startsWith("/analyse/") ? "/analyse" : "/");
