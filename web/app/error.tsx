"use client";

import { unstable_isUnrecognizedActionError as isOutOfDate } from "next/navigation";
import { useEffect } from "react";
import { Failed } from "@/components/messages";

export default function ErrorPage({ error }: { error: Error }) {
  const old = isOutOfDate(error); // this page is from before an update, so fetch the new one straight away
  useEffect(() => { if (old) location.reload(); }, [old]);
  return <main><Failed /></main>;
}
