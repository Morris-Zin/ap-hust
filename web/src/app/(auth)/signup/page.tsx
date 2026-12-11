import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { getDict } from "@/i18n";

export const metadata: Metadata = { title: getDict("en").meta.signupTitle };

export default function SignupPage() {
  return <AuthShell locale="en" mode="signup" />;
}
