import Form from "next/form";

export function CompanySearch({ value = "", error }: { value?: string; error?: string }) {
  return (
    <Form action="/analyse" role="search" className="w-full max-w-xl">
      <label htmlFor="q" className="mb-1 block text-sm text-soft">Company name or ticker</label>
      <div className="flex gap-2">
        <input id="q" name="q" type="search" defaultValue={value} required maxLength={40} autoComplete="off" placeholder="Helixon or HLXN" aria-describedby={error ? "q-error" : undefined} aria-invalid={error ? true : undefined} className="field" />
        <button className="button shrink-0">Analyse</button>
      </div>
      {error && <p id="q-error" role="alert" className="mt-2 text-sm text-loss">{error}</p>}
    </Form>
  );
}
