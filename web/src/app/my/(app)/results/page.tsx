import { Suspense } from "react";
import type { Metadata } from "next";
import { getDict } from "@/i18n";
import { ResultsScreen } from "@/components/app/ResultsScreen";

export const metadata: Metadata = { title: getDict("my").app.nav.history };

export default function Page() {
  return (
    <Suspense>
      <ResultsScreen />
    </Suspense>
  );
}
