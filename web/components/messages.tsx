import Link from "next/link";

export function Missing() {
  return (
    <div className="mx-auto flex min-h-[60dvh] max-w-md flex-col justify-center px-5">
      <h1>We can&apos;t find that page</h1>
      <p className="mb-6 mt-1 text-soft">The address may be wrong, or the company isn&apos;t in the data yet.</p>
      <Link href="/analyse" className="button self-start">Find a company</Link>
    </div>
  );
}

export function Failed({ retry }: { retry: () => void }) {
  return (
    <div className="mx-auto flex min-h-[60dvh] max-w-md flex-col justify-center px-5">
      <h1>This page didn&apos;t load</h1>
      <p className="mb-6 mt-1 text-soft">Try again. If it keeps happening, come back in a few minutes.</p>
      <button type="button" className="button self-start" onClick={retry}>Try again</button>
    </div>
  );
}
