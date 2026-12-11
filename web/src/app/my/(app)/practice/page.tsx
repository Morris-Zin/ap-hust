import type { Metadata } from "next";
import { getDict } from "@/i18n";
import { PracticeScreen } from "@/components/app/PracticeScreen";

export const metadata: Metadata = { title: getDict("my").app.nav.practice };

export default function Page() {
  return <PracticeScreen locale="my" />;
}
