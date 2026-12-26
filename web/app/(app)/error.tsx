"use client";

import { Failed } from "@/components/messages";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <Failed retry={reset} />;
}
