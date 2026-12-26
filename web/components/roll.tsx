const STRIP = "9\n0\n1\n2\n3\n4\n5\n6\n7\n8\n9\n0"; // one spare at each end, so a bounce never shows a gap

/** A figure whose digits roll into place. Screen readers get the plain text. */
export function Roll({ text }: { text: string }) {
  const parts = [...text];
  return (
    <span className="whitespace-nowrap">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{parts.map((c, i) => /\d/.test(c)
        ? <span key={parts.length - i} className="digit" style={{ "--d": c, "--i": i } as React.CSSProperties}><span>{STRIP}</span></span>
        : <span key={`${parts.length - i}${c}`}>{c}</span>)}</span>
    </span>
  );
}
