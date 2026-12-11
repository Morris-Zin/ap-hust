import { Suspense } from "react";
import type { Metadata } from "next";
import { getDict } from "@/i18n";
import { DashboardScreen } from "@/components/app/DashboardScreen";

export const metadata: Metadata = { title: getDict("en").app.nav.dashboard };

export default function Page() {
  return (
    <Suspense>
      <DashboardScreen />
    </Suspense>
  );
}
