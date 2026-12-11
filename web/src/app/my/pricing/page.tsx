import type { Metadata } from "next";
import { PricingPage } from "@/components/marketing/pricing-page";
import { getDict } from "@/i18n";

const t = getDict("my").meta;
export const metadata: Metadata = { title: t.pricingTitle, description: t.pricingDescription };

export default function PricingMy() {
  return <PricingPage locale="my" />;
}
