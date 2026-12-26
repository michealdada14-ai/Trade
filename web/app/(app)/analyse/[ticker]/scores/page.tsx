import { ScorePanel } from "@/components/company/score";
import { type CompanyParams, companyTitle, loadCompany } from "@/lib/company";
import { reportOn } from "@/lib/report";

export const generateMetadata = (props: CompanyParams) => companyTitle(props, "scores");

export default async function Scores(props: CompanyParams) {
  const { company, years } = await loadCompany(props);
  if (!years.length) return <p className="text-soft">There are no accounts to score.</p>;
  const { quality, attractiveness } = await reportOn(company, years);
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <ScorePanel title="Business quality" note="Is it a good company?" score={quality} />
        <ScorePanel title="Attractiveness" note="Is it a good investment at today's price?" score={attractiveness} />
      </div>
      <p className="max-w-3xl text-sm text-soft">75 or more is strong, 55 good, 40 mixed, and below that weak. Fixed rules turn each figure into points, and parts without data are left out. Businesses with thin margins, such as supermarkets, score lower even when well run. The rules can&apos;t see things like management honesty, brands or new rivals, and &ldquo;Signs of an advantage&rdquo; is only a hint from margins. A high score isn&apos;t a promise of good returns.</p>
    </div>
  );
}
