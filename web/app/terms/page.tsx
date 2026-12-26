import type { Metadata } from "next";
import { Legal } from "@/components/legal";

export const metadata: Metadata = { title: "Terms" };

export default function Terms() {
  return <Legal title="Terms" updated="26 December 2026" sections={[
    ["Private use", "This site is for its owner's personal use. Please don't try to access it without permission."],
    ["Not financial advice", "White Lotus organises information and calculates estimates. It isn't regulated financial advice and doesn't take anyone's full circumstances into account."],
    ["Estimates can be wrong", "Scores, fair values and forecasts depend on assumptions and may be wrong. Data can be late, incomplete or mistaken, so check important figures against the company's own reports."],
    ["Investment risk", "Investments can fall as well as rise, and you may get back less than you put in."],
  ]} />;
}
