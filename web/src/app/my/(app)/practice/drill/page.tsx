import { Suspense } from "react";
import type { Metadata } from "next";
import { getDict } from "@/i18n";
import { DrillScreen } from "@/components/app/DrillScreen";

export const metadata: Metadata = { title: getDict("my").app.nav.practice };

export default function Page() {
  return (
    <Suspense>
      <DrillScreen />
    </Suspense>
  );
}
