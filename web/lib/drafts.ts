/** Keeps what was typed when the page locks, in this tab only, and puts it back after logging in. */
const KEY = "longview:draft";
type Field = HTMLInputElement | HTMLTextAreaElement;
type Draft = { path: string; typed: [id: string, value: string][] };
const here = () => location.pathname + location.search;

export function keepDraft(): void {
  const fields = [...document.querySelectorAll<Field>("main textarea[id], main input[id]:not([type=hidden], [type=password], [type=range], [type=radio], [type=checkbox])")];
  const typed = fields.filter((f) => f.value).map((f): [string, string] => [f.id, f.value]);
  try { if (typed.length) sessionStorage.setItem(KEY, JSON.stringify({ path: here(), typed } satisfies Draft)); } catch { /* nothing to keep it in */ }
}

function fill(field: Field, value: string): void {
  if (field.value === value) return;
  // Set the way typing would, so the page's own code notices.
  Object.getOwnPropertyDescriptor(field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, "value")?.set?.call(field, value);
  field.dispatchEvent(new Event("input", { bubbles: true }));
}

/** Pages arrive in parts, so it waits up to ten seconds for the boxes to appear. */
export function restoreDraft(): () => void {
  let draft: Draft | null = null;
  try { draft = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Draft | null; sessionStorage.removeItem(KEY); } catch { /* nothing kept */ }
  if (draft?.path !== here()) return () => {};
  const { typed } = draft;
  let tries = 0;
  const timer = setInterval(() => {
    const found = typed.flatMap(([id, value]) => { const f = document.getElementById(id); return f instanceof HTMLInputElement || f instanceof HTMLTextAreaElement ? [{ f, value }] : []; });
    if (found.length < typed.length && ++tries < 40) return;
    clearInterval(timer);
    setTimeout(() => found.forEach(({ f, value }) => fill(f, value)), 250);
  }, 250);
  return () => clearInterval(timer);
}
