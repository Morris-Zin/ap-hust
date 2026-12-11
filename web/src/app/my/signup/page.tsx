import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { getDict } from "@/i18n";

export const metadata: Metadata = { title: getDict("my").meta.signupTitle };

export default function SignupPage() {
  return <AuthShell locale="my" mode="signup" />;
}
