import type { Metadata } from "next";
import { Missing } from "@/components/messages";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return <main><Missing /></main>;
}
