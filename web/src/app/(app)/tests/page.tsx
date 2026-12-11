import type { Metadata } from "next";
import { getDict } from "@/i18n";
import { TestsScreen } from "@/components/app/TestsScreen";

export const metadata: Metadata = { title: getDict("en").app.nav.tests };

export default function Page() {
  return <TestsScreen locale="en" />;
}
