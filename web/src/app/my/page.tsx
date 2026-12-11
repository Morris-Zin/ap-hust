import type { Metadata } from "next";
import { Landing } from "@/components/marketing/landing";
import { getDict } from "@/i18n";

const t = getDict("my").meta;
export const metadata: Metadata = { title: { absolute: t.title }, description: t.description };

export default function HomeMy() {
  return <Landing locale="my" />;
}
